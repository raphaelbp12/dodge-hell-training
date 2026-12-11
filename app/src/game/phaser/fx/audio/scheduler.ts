import { AUDIO_POLICY } from "./policy";

export type ScheduledStep = Readonly<{ step: number; time: number }>;

/**
 * Lookahead scheduler arithmetic on an audio clock, with no Web Audio in it.
 * `due(now)` returns every step whose time falls before `now + lookahead`.
 * A gap in calls (pause, mute) is not caught up: the next step restarts just
 * after `now` and the step counter carries on, so the bar stays aligned.
 */
export class StepScheduler {
  private nextTime = 0;
  private nextStep = 0;
  private started = false;
  private stepSeconds: number;

  constructor(stepSeconds: number) {
    this.stepSeconds = stepSeconds;
  }

  setStepSeconds(stepSeconds: number): void {
    this.stepSeconds = stepSeconds;
  }

  restart(): void {
    this.started = false;
    this.nextStep = 0;
  }

  due(now: number): ScheduledStep[] {
    if (!this.started) {
      this.started = true;
      this.nextTime = now + AUDIO_POLICY.startDelaySeconds;
    } else if (this.nextTime < now) {
      this.nextTime = now + AUDIO_POLICY.startDelaySeconds;
    }
    const steps: ScheduledStep[] = [];
    while (this.nextTime < now + AUDIO_POLICY.lookaheadSeconds) {
      steps.push({ step: this.nextStep, time: this.nextTime });
      this.nextStep++;
      this.nextTime += this.stepSeconds;
    }
    return steps;
  }
}
