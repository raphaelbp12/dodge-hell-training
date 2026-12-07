"""List the rooms (levels) of a Just Dodge data.win, or the object instances placed in given rooms.

Usage:
    python jdl-rooms.py <data.win>                 # every room name
    python jdl-rooms.py <data.win> lvlO3Miasma ... # instances of the named rooms

Reads the GameMaker ROOM, OBJT and CODE chunks directly; UndertaleModTool's code dump does not include room layouts.
Field offsets match the GMS2 room format of the Steam build read on 2026-12-07 (see extraction.md).
"""
import struct
import sys

D = open(sys.argv[1], 'rb').read()
assert D[:4] == b'FORM', 'not a GameMaker data file'
u32 = lambda o: struct.unpack_from('<I', D, o)[0]
i32 = lambda o: struct.unpack_from('<i', D, o)[0]
f32 = lambda o: struct.unpack_from('<f', D, o)[0]

chunks = {}
p = 8
while p < len(D):
    chunks[D[p:p + 4].decode()] = p + 8
    p += 8 + u32(p + 4)


def s(ptr):  # GameMaker string pointers point at the text; its length precedes it
    return D[ptr:ptr + u32(ptr - 4)].decode('utf8', 'replace') if ptr else None


def plist(off):
    return [u32(off + 4 + 4 * i) for i in range(u32(off))]


objs = [s(u32(e)) for e in plist(chunks['OBJT'])]
codes = [s(u32(e)) for e in plist(chunks['CODE'])]
ref = lambda table, i: table[i] if i >= 0 else None

want = set(sys.argv[2:])
for e in plist(chunks['ROOM']):
    name = s(u32(e))
    if not want:
        print(name)
        continue
    if name not in want:
        continue
    insts = plist(u32(e + 48))
    print(f"== {name} {u32(e + 8)}x{u32(e + 12)} px, room code={ref(codes, i32(e + 32))}, {len(insts)} instances")
    print("object,x,y,scaleX,scaleY,rotationDeg,creationCode,preCreateCode")
    for g in insts:
        print(','.join(str(v) for v in (
            ref(objs, i32(g + 8)), i32(g), i32(g + 4), round(f32(g + 20), 3), round(f32(g + 24), 3),
            round(f32(g + 40), 2), ref(codes, i32(g + 16)), ref(codes, i32(g + 44)))))
