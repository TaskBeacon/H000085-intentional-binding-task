import {
  StimBank,
  SubInfo,
  TaskSettings,
  TrialBuilder,
  mountTaskApp,
  next_trial_id,
  parsePsyflowConfig,
  reset_trial_counter,
  set_trial_context,
  type CompiledTrial,
  type ReducedTrialRow
} from "psyflow-web";

import { runTrial } from "./src/run_trial";
import { shuffledConditions, summarizeTrials } from "./src/utils";

type Settings = TaskSettings & Record<string, unknown>;
const TASK_ID = "H000085-intentional-binding-task";

async function loadText(url: URL, label: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load ${label}`);
  return response.text();
}

function waitScreen(
  stimBank: StimBank,
  id: string,
  stimId: string,
  index: number,
  values?: (rows: ReducedTrialRow[]) => Record<string, unknown>
): CompiledTrial {
  const trial = new TrialBuilder({
    trial_id: id,
    block_id: id,
    trial_index: index,
    condition: id
  });
  const unit = trial.unit(id).addStim(
    values
      ? (_snapshot, runtime) => stimBank.get_and_format(stimId, values(runtime.getReducedRows()))
      : stimBank.get(stimId)
  );
  set_trial_context(unit, {
    trial_id: id,
    phase: id,
    valid_keys: ["space"],
    block_id: id,
    condition_id: id,
    task_factors: { stage: id },
    stim_id: stimId
  });
  unit.waitAndContinue({ keys: ["space"] });
  return trial.build();
}

function compileTrial(
  settings: Settings,
  stimBank: StimBank,
  condition: string,
  blockId: string,
  blockIndex: number,
  trialIndex: number,
  isPractice: boolean
) {
  const trial = new TrialBuilder({
    trial_id: next_trial_id(),
    block_id: blockId,
    trial_index: trialIndex,
    condition
  });
  runTrial(trial, condition, {
    settings,
    stimBank,
    block_id: blockId,
    block_idx: blockIndex,
    is_practice: isPractice
  });
  return trial.build();
}

function buildTrials(
  settings: Settings,
  stimBank: StimBank,
  subjectData: Record<string, string | number>
) {
  reset_trial_counter();
  const trials: CompiledTrial[] = [
    waitScreen(stimBank, "instruction", "instruction", -10)
  ];
  const conditionOrder = shuffledConditions(
    settings.conditions.map(String),
    Number(settings.overall_seed),
    subjectData.subject_id
  );
  let blockIndex = 0;
  let globalIndex = 0;
  for (const condition of conditionOrder) {
    trials.push(
      waitScreen(stimBank, `block_${condition}`, `block_${condition}`, globalIndex++)
    );
    const practiceCount = Number(settings.practice_trials_per_block);
    if (practiceCount > 0) {
      for (let index = 0; index < practiceCount; index += 1) {
        trials.push(compileTrial(
          settings,
          stimBank,
          condition,
          `${condition}_practice`,
          blockIndex,
          index,
          true
        ));
      }
      blockIndex += 1;
      trials.push(
        waitScreen(stimBank, `${condition}_practice_complete`, "practice_complete", globalIndex++)
      );
    }
    const scoredCount = Number(settings.scored_trials_per_block);
    for (let index = 0; index < scoredCount; index += 1) {
      trials.push(compileTrial(
        settings,
        stimBank,
        condition,
        `${condition}_scored`,
        blockIndex,
        index,
        false
      ));
    }
    blockIndex += 1;
  }
  trials.push(
    waitScreen(stimBank, "good_bye", "good_bye", globalIndex, (rows) => {
      const summary = summarizeTrials(rows);
      return {
        completed: summary.completed,
        valid: summary.valid,
        mean_abs_error: summary.mean_abs_error.toFixed(1)
      };
    })
  );
  return trials;
}

export async function main(root: HTMLElement) {
  const yamlText = await loadText(
    new URL("./config/config.yaml", import.meta.url),
    "./config/config.yaml"
  );
  const parsed = parsePsyflowConfig(yamlText, import.meta.url);
  const settings = TaskSettings.from_dict(parsed.task_config) as Settings;
  settings.triggers = parsed.trigger_config;
  const stimBank = new StimBank(parsed.stim_config);
  return mountTaskApp({
    root,
    task_id: TASK_ID,
    task_name: "Intentional Binding Task",
    task_description:
      "Browser companion for canonical T000085 four-condition Libet-clock intentional-binding task.",
    settings,
    subInfo: new SubInfo(parsed.subform_config),
    stimBank,
    buildTrials: (subjectData) => buildTrials(settings, stimBank, subjectData)
  });
}

export default main;

