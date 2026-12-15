"""Rough GameMaker (bytecode 17, 2023.8+) decompiler: python -I gmdis.py game.unx > out.txt

shortcut: expression stack only, no control-flow recovery (gotos and labels), swap-dup
printed raw. Enough to read a small game; use UndertaleModTool for anything larger.
"""
import struct
import sys

d = open(sys.argv[1], "rb").read()
u32 = lambda p: struct.unpack_from("<I", d, p)[0]
i32 = lambda p: struct.unpack_from("<i", d, p)[0]

chunks, p = {}, 8
while p < len(d):
    chunks[d[p:p + 4].decode()] = (p + 8, u32(p + 4))
    p += 8 + u32(p + 4)


def s(ptr):
    return d[ptr:ptr + u32(ptr - 4)].decode("utf-8", "replace") if ptr else ""


def plist(name):
    off = chunks[name][0]
    return [u32(off + 4 + 4 * i) for i in range(u32(off))]


strings = [s(q + 4) for q in plist("STRG")]
assets = {0: [s(u32(q)) for q in plist("OBJT")], 1: [s(u32(q)) for q in plist("SPRT")],
          3: [s(u32(q)) for q in plist("ROOM")]}


def chain(first, occ, name, out, ok):
    addr = first if d[first + 3] in ok else first - 4  # 2.3+ functions point at the ref word
    for _ in range(occ):
        out[addr] = name
        addr += u32(addr + 4) & 0x07FFFFFF


varat, funcat = {}, {}
off, size = chunks["VARI"]
for q in range(off + 12, off + size - 19, 20):
    if u32(q + 12):
        chain(u32(q + 16), u32(q + 12), s(u32(q)), varat, (0x45, 0xC0, 0xC1, 0xC2, 0xC3))
off = chunks["FUNC"][0]
for i in range(u32(off)):
    q = off + 4 + 12 * i
    if u32(q + 4):
        chain(u32(q + 8), u32(q + 4), s(u32(q)), funcat, (0xD9, 0xC0, 0xFF))

BIN = {8: "*", 9: "/", 0xA: "div", 0xB: "%", 0xC: "+", 0xD: "-", 0xE: "&", 0xF: "|",
       0x10: "^", 0x13: "<<", 0x14: ">>"}
CMP = {1: "<", 2: "<=", 3: "==", 4: "!=", 5: ">=", 6: ">"}
INST = {-1: "", -2: "other.", -5: "global.", -6: "", -7: "", -15: "", -16: "static."}
EXTRA = {0: 8, 1: 4, 2: 4, 3: 8, 4: 4, 5: 4, 6: 4, 15: 0}


def inst(x):
    try:
        n = int(x)
    except ValueError:
        return f"{x}."
    if n in INST:
        return INST[n]
    return f"{assets[0][n]}." if 0 <= n < len(assets[0]) else f"inst({n})."


def num(x):
    return str(int(x)) if x == int(x) else f"{x:.6g}"


def decompile(start, length, children):
    words = range(start, start + length, 4)
    labels = set()
    a = start
    sizes = {}
    while a < start + length:  # first pass: instruction sizes and jump targets
        w, op, t = u32(a), d[a + 3], d[a + 2] & 15
        n = 4
        if op in (0xC0, 0xC1, 0xC2, 0xC3):
            n += EXTRA[t]
        elif op == 0x45 and t != 15 or op == 0xD9 or op == 0xFF and t == 2:
            n += 4
        elif op in (0xB6, 0xB7, 0xB8, 0xBA, 0xBB) and w & 0xFFFFFF != 0xF00000:
            j = w & 0x7FFFFF
            labels.add(a + 4 * (j - 0x800000 if j & 0x400000 else j))
        sizes[a] = n
        a += n
    st, out = [], []
    pop = lambda: st.pop() if st else "?"
    emit = lambda line: out.append("    " + line)
    for a in sizes:
        if a in children:
            out.append(f"  -- function {children[a]}")
        if a in labels:
            out.append(f"  L{a - start}:" + (f"   [stack: {st}]" if st else ""))
        w, op, t, t2 = u32(a), d[a + 3], d[a + 2] & 15, d[a + 2] >> 4
        lo = struct.unpack_from("<h", d, a)[0]
        if op in BIN:
            b, x = pop(), pop()
            st.append(f"({x} {BIN[op]} {b})")
        elif op == 0x15:
            b, x = pop(), pop()
            st.append(f"({x} {CMP[d[a + 1]]} {b})")
        elif op == 0x11:
            st.append(f"-{pop()}")
        elif op == 0x12:
            st.append(f"!{pop()}")
        elif op == 0x84:
            st.append(str(lo))
        elif op in (0xC0, 0xC1, 0xC2, 0xC3):
            if t == 5:
                kind, name = d[a + 7] & 0xF8, varat.get(a, "?var")
                if kind == 0x00:
                    idx = pop()
                    st.append(f"{inst(pop())}{name}[{idx}]")
                elif kind == 0x80:
                    st.append(f"{inst(pop())}{name}")
                else:
                    st.append(f"{inst(lo)}{name}")
            elif t == 15:
                st.append(str(lo))
            elif t == 6:
                st.append(repr(strings[u32(a + 4)]))
            elif t == 0:
                st.append(num(struct.unpack_from("<d", d, a + 4)[0]))
            elif t == 1:
                st.append(num(struct.unpack_from("<f", d, a + 4)[0]))
            elif t == 3:
                st.append(str(struct.unpack_from("<q", d, a + 4)[0]))
            else:
                st.append(funcat.get(a) or str(i32(a + 4)))
        elif op == 0x45:
            if t == 15:
                emit(f"<popswap {lo}>")
                continue
            kind, name = d[a + 7] & 0xF8, varat.get(a, "?var")
            val = pop() if t == 2 else None
            if kind == 0x00:
                idx = pop()
                target = f"{inst(pop())}{name}[{idx}]"
            elif kind == 0x80:
                target = f"{inst(pop())}{name}"
            else:
                target = f"{inst(lo)}{name}"
            emit(f"{target} = {pop() if val is None else val}")
        elif op == 0x86:
            if d[a + 1]:
                emit(f"<dup swap {w & 0xFFFF:#x}>")
            else:
                st.extend(st[-(d[a] + 1):])
        elif op == 0xD9:
            args = [pop() for _ in range(lo)]
            st.append(f"{funcat.get(a, '?fn')}({', '.join(args)})")
        elif op == 0x99:
            fn, _self = pop(), pop()
            args = [pop() for _ in range(lo)]
            st.append(f"{fn}({', '.join(args)})")
        elif op == 0x9E:
            emit(pop())
        elif op == 0x9C:
            emit(f"return {pop()}")
        elif op == 0x9D:
            emit("exit")
        elif op in (0xB6, 0xB7, 0xB8, 0xBA, 0xBB):
            if w & 0xFFFFFF == 0xF00000:
                emit("<popenv break>")
                continue
            j = w & 0x7FFFFF
            target = f"L{a - start + 4 * (j - 0x800000 if j & 0x400000 else j)}"
            if op == 0xB6:
                emit(f"goto {target}")
            elif op == 0xB7:
                emit(f"if {pop()} goto {target}")
            elif op == 0xB8:
                emit(f"if !{pop()} goto {target}")
            elif op == 0xBA:
                emit(f"with ({inst(pop())[:-1] or 'self'}) {{   // to {target}")
            else:
                emit("}")
        elif op == 0xFF:
            if lo == -11:
                v = i32(a + 4)
                names = assets.get(v >> 24, [])
                st.append(funcat.get(a) or (names[v & 0xFFFFFF] if (v & 0xFFFFFF) < len(names)
                                            else f"asset({v >> 24}:{v & 0xFFFFFF})"))
            elif lo == -5:
                pop()
            elif lo == -2:
                idx = pop()
                st.append(f"{pop()}[{idx}]")
            elif lo == -4:
                idx = pop()
                st.append(f"{pop()}[{idx}]")
            elif lo == -3:
                idx, arr = pop(), pop()
                emit(f"{arr}[{idx}] = {pop()}")
            elif lo == -6:
                st.append("static_ok")
            elif lo == -10:
                st.append(f"is_nullish({st[-1] if st else '?'})")
        elif op != 0x07:
            emit(f"<op {op:#x} {w:#010x}>")
    if st:
        emit(f"<leftover stack {st}>")
    return out


entries = []
for q in plist("CODE"):
    rel = q + 12
    entries.append((s(u32(q)), u32(q + 4), rel + i32(rel), u32(q + 16)))
for name, length, addr, offset in entries:
    if offset:
        continue
    kids = {a + o: n for n, _, a, o in entries if a == addr and o}
    print(f"\n=== {name} ({length} bytes)")
    print("\n".join(decompile(addr, length, kids)))
