import {
  set_trial_context,
  type StimBank,
  type TaskSettings,
  type TrialBuilder,
  type TrialSnapshot
} from "psyflow-web";

import {
  circularErrorUnits,
  clockPosition,
  deterministicTrialValues,
  makeClockStim,
  makeReportTargets,
  resolveCondition
} from "./utils";

type Settings = TaskSettings & Record<string, unknown>;

const responseOf = (snapshot: TrialSnapshot, label: string) => {
  const response = snapshot.units[label]?.response;
  return typeof response === "string" && response ? response : null;
};

const rtOf = (snapshot: TrialSnapshot, label: string) => {
  const raw = snapshot.units[label]?.rt;
  if (typeof raw !== "number") return null;
  return Number.isFinite(raw) ? raw : null;
};

const triggerMap = (settings: Settings) => {
  const triggers = settings.triggers as Record<string, unknown>;
  return ((triggers?.map && typeof triggers.map === "object")
    ? triggers.map
    : triggers) as Record<string, number>;
};

export function runTrial(
  trial: TrialBuilder,
  condition: string,
  options: {
    settings: Settings;
    stimBank: StimBank;
    block_id: string;
    block_idx: number;
    is_practice: boolean;
  }
) {
  const { settings, stimBank, block_id, block_idx, is_practice } = options;
  const plan = resolveCondition(condition);
  const triggers = triggerMap(settings);
  const period = Number(settings.clock_period);
  const toneDuration = Number(settings.tone_duration);
  const actionToneDelay = Number(settings.action_tone_delay);
  const trialValues = deterministicTrialValues({
    overallSeed: Number(settings.overall_seed),
    trialId: trial.trial_id,
    startPositions: (settings.clock_start_positions as number[]).map(Number),
    latencyRange: (settings.baseline_tone_latency as [number, number]).map(Number) as [number, number]
  });
  const baseFactors = {
    ...plan,
    block_idx,
    is_practice,
    clock_start_position: trialValues.start_position,
    baseline_tone_latency_s: plan.condition_id === "baseline_tone"
      ? trialValues.baseline_tone_latency_s
      : null
  };
  Object.entries(baseFactors).forEach(([key, value]) => trial.setTrialState(key, value));

  const context = (
    unit: any,
    phase: string,
    deadline: number,
    validKeys: string[],
    stimId: string,
    extra: Record<string, unknown> = {}
  ) => set_trial_context(unit, {
    trial_id: trial.trial_id,
    phase,
    deadline_s: deadline,
    valid_keys: validKeys,
    block_id,
    condition_id: plan.condition_id,
    task_factors: { ...baseFactors, stage: phase, ...extra },
    stim_id: stimId
  });

  const animatedClock = (elapsedOffset: number) => makeClockStim({
    startPosition: trialValues.start_position,
    periodSeconds: period,
    animated: true,
    elapsedOffset
  });
  const actionRt = (snapshot: TrialSnapshot) => rtOf(snapshot, "clock_running") ?? 0;
  const toneElapsed = (snapshot: TrialSnapshot) => plan.context === "baseline"
    ? trialValues.baseline_tone_latency_s
    : actionRt(snapshot) + actionToneDelay;
  const criticalElapsed = (snapshot: TrialSnapshot) => plan.judged_event === "action"
    ? actionRt(snapshot)
    : toneElapsed(snapshot);
  const validAction = (snapshot: TrialSnapshot) =>
    !plan.has_action || responseOf(snapshot, "clock_running") !== null;
  const postStartElapsed = (snapshot: TrialSnapshot) => plan.has_tone
    ? toneElapsed(snapshot) + toneDuration
    : actionRt(snapshot);
  const elapsedAfterCriticalAtPost = plan.judged_event === "action"
    ? (plan.has_tone ? actionToneDelay + toneDuration : 0)
    : toneDuration;
  const postDuration = Math.max(
    0,
    Number(settings.post_event_duration) - elapsedAfterCriticalAtPost
  );
  const actualPosition = (snapshot: TrialSnapshot) => clockPosition(
    trialValues.start_position,
    criticalElapsed(snapshot),
    period
  );

  const warning = trial.unit("warning").addStim(stimBank.get("warning"));
  context(warning, "warning", Number(settings.warning_duration), [], "new_trial_warning");
  warning.show({
    duration: Number(settings.warning_duration),
    onset_trigger: triggers[`warning_${plan.condition_id}`]
  });

  const fixation = trial.unit("fixation").addStim(stimBank.get("fixation"));
  context(fixation, "fixation", Number(settings.fixation_duration), [], "central_fixation");
  fixation.show({ duration: Number(settings.fixation_duration), onset_trigger: triggers.fixation });

  const stationary = trial.unit("clock_stationary").addStim(makeClockStim({
    startPosition: trialValues.start_position,
    periodSeconds: period
  }));
  context(stationary, "clock_stationary", Number(settings.stationary_duration), [], `libet_clock_start_${trialValues.start_position}`);
  stationary.show({ duration: Number(settings.stationary_duration), onset_trigger: triggers.clock_stationary });

  const running = trial.unit("clock_running").addStim(animatedClock(0));
  if (plan.has_action) {
    const actionKey = String(settings.action_key);
    context(running, "clock_running", Number(settings.action_window), [actionKey], "rotating_libet_clock_action");
    running.captureResponse({
      keys: [actionKey],
      duration: Number(settings.action_window),
      onset_trigger: triggers[`clock_${plan.condition_id}`],
      response_trigger: { [actionKey]: triggers.action },
      timeout_trigger: triggers.action_timeout,
      terminate_on_response: true
    });
  } else {
    context(running, "clock_running", trialValues.baseline_tone_latency_s, [], "rotating_libet_clock_tone_wait", {
      scheduled_tone_latency_s: trialValues.baseline_tone_latency_s
    });
    running.show({
      duration: trialValues.baseline_tone_latency_s,
      onset_trigger: triggers[`clock_${plan.condition_id}`]
    });
  }

  if (plan.context === "operant") {
    const delay = trial
      .unit("action_tone_delay")
      .addStim((snapshot) => animatedClock(actionRt(snapshot)))
      .when(validAction);
    context(delay, "action_tone_delay", actionToneDelay, [], "rotating_clock_action_tone_delay");
    delay.show({ duration: actionToneDelay });
  }

  if (plan.has_tone) {
    const tone = trial
      .unit("tone")
      .addStim((snapshot) => animatedClock(toneElapsed(snapshot)))
      .addStim(stimBank.get("outcome_tone"))
      .when(validAction);
    context(tone, "tone", toneDuration, [], "tone_1000hz_100ms");
    tone.show({ duration: toneDuration, onset_trigger: triggers.tone });
  }

  const post = trial
    .unit("post_event_clock")
    .addStim((snapshot) => animatedClock(postStartElapsed(snapshot)))
    .when(validAction);
  context(post, "post_event_clock", postDuration, [], "rotating_libet_clock_post_event");
  post.show({ duration: postDuration, onset_trigger: triggers.post_event_clock });

  const reportTargets = makeReportTargets(Number(settings.clock_radius));
  const promptId = plan.judged_event === "action" ? "report_action" : "report_tone";
  const report = trial
    .unit("clock_report")
    .addStim(makeClockStim({
      startPosition: trialValues.start_position,
      periodSeconds: period,
      includeHand: false
    }))
    .addStim(stimBank.get(promptId))
    .when(validAction);
  context(report, "clock_report", Number(settings.report_window), Object.keys(reportTargets), `clock_report_${plan.judged_event}`, {
    actual_event_position: actualPosition
  });
  report.capturePointerSequence({
    targets: reportTargets,
    max_selections: 1,
    duration: Number(settings.report_window),
    onset_trigger: triggers.report,
    selection_trigger: triggers.report_selection,
    complete_trigger: triggers.report_complete,
    timeout_trigger: triggers.report_timeout,
    highlight_color: "rgba(21,128,120,0.25)",
    highlight_duration_s: 0.12
  });

  const iti = trial.unit("iti").addStim(stimBank.get("blank"));
  context(iti, "iti", Number(settings.iti_duration), [], "blank_iti");
  iti.show({ duration: Number(settings.iti_duration), onset_trigger: triggers.iti });

  trial.finalize((snapshot, _runtime, helpers) => {
    const actionResponse = plan.has_action ? responseOf(snapshot, "clock_running") : null;
    const actionRtSeconds = plan.has_action ? rtOf(snapshot, "clock_running") : null;
    const valid = !plan.has_action || actionResponse !== null;
    const reported = valid ? responseOf(snapshot, "clock_report") : null;
    const reportedPosition = reported === null ? null : Number(reported);
    const actual = valid ? actualPosition(snapshot) : null;
    const errorUnits = reportedPosition !== null && actual !== null
      ? circularErrorUnits(reportedPosition, actual)
      : null;
    helpers.setTrialState("action_response", actionResponse ?? "");
    helpers.setTrialState("action_rt_s", actionRtSeconds);
    helpers.setTrialState("tone_elapsed_s", valid && plan.has_tone ? toneElapsed(snapshot) : null);
    helpers.setTrialState("critical_event_elapsed_s", valid ? criticalElapsed(snapshot) : null);
    helpers.setTrialState("actual_event_position", actual);
    helpers.setTrialState("reported_position", reportedPosition);
    helpers.setTrialState("judgment_error_units", errorUnits);
    helpers.setTrialState(
      "judgment_error_ms",
      errorUnits === null ? null : errorUnits * period * 1000 / Number(settings.clock_positions)
    );
    helpers.setTrialState("valid_trial", Boolean(valid && reportedPosition !== null));
  });
  return trial;
}

export { runTrial as run_trial };
export default runTrial;
