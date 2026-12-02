import { Milestone } from './types.ts';

export interface MilestoneRiddle {
  milestoneId: number;
  askedBy: string;
  question: string;
  options: string[];
  correctIndex: number;
  hint: string;
  successMessage: string;
}

export const MILESTONE_RIDDLES: Record<number, MilestoneRiddle> = {
  1: {
    milestoneId: 1,
    askedBy: 'Ally',
    question:
      'Pagpasok mo sa akin, puno lang ako ng mga kahon at tahimik na dingding. Pero paglipas ng mga gabi, nagiging puwang ako ng tawanan, kape, at pahinga—at dito mo napagtanto na ang tunay na uuwian ay may pangalan pala. Ano ang tinutukoy ko?',
    options: [
      'Isang bagong gusali na puno ng ilaw',
      'Pag-uwi sa piling ng taong mahal mo',
      'Paglipat sa mas malaking lungsod',
      'Pagbubukas ng lumang baul ng larawan',
    ],
    correctIndex: 1,
    hint: 'Isipin ang ibig sabihin ng salitang "home" kapag hindi semento o address ang nagbibigay ng pahinga.',
    successMessage: 'Tumpak! Home is a person talaga—eto na ang Key of Makaturing!',
  },
  2: {
    milestoneId: 2,
    askedBy: 'Kuya Guard',
    question:
      "Sa gitna ng ingay ng daan-daang yapak, hindi ako nagsalita at hindi rin ako lumapit. Isang saglit lang akong dumaan sa hangin bago pa ang unang 'Hi,' pero sapat na ako para huminto ang mundo ninyong dalawa. Ano ako?",
    options: [
      'Unang sabay na pagsakay sa tren',
      'Unang sulyap at pagtatagpo ng mata',
      'Unang pagpapalitan ng regalo',
      'Unang pag-inom ng mainit na kape',
    ],
    correctIndex: 1,
    hint: 'Bago pa lumabas ang boses at awkward na greeting, ano ang unang nag-connect sa inyo sa gitna ng crowd?',
    successMessage: 'Boom, tumpak Sir Arky! Approved na ang Digital Passport Stamp mo!',
  },
  3: {
    milestoneId: 3,
    askedBy: 'Front Desk Receptionist',
    question:
      'Hinahalo mo ako mula sa iba’t ibang lasa, pinapainit sa gitna ng lamesa, at unti-unti kong tinutunaw ang pagod ng buong linggo habang lumalalim ang usapan. Hindi ako inumin sa tasa, pero hinihigop mo ako nang dahan-dahan. Ano ako?',
    options: [
      'Mainit na sabaw sa gitnang kaldero',
      'Bagong lutong kanin sa palayok',
      'Inihaw na karne sa uling',
      'Pritong ulam sa kawali',
    ],
    correctIndex: 0,
    hint: 'Hindi ako kanin o prito—hinahalo ang sariling sauce para sa akin at umuusok ako sa cauldron!',
    successMessage: 'Sarap! Warm comfort for the soul—eto na ang Aromatic Broth Spoon!',
  },
  4: {
    milestoneId: 4,
    askedBy: 'Fukerat',
    question:
      'Hindi ako maririnig sa ingay ng papuri at hindi rin ako nakikita sa mamahaling regalo. Lumalabas lang ako kapag tahimik kang nakikinig at nagmamahal nang walang tinatagong kundisyon o filter. Ano ako?',
    options: [
      'Matinding bilis sa trabaho',
      'Lakas ng loob sa paglalakbay',
      'Totoong puso at wagas na katapatan',
      'Husay sa pagbibigay ng payo',
    ],
    correctIndex: 2,
    hint: 'Tungkol ito sa pagiging totoo at pagmamahal na "no filter, all heart"—hindi skill o lakas ng loob lang.',
    successMessage: 'Korek! Tanggapin mo ang kumikislap na Golden Blessing ni Fukerat!',
  },
  5: {
    milestoneId: 5,
    askedBy: 'Ate Lei',
    question:
      'Hindi ako nasusukat sa dami ng overtime o taas ng posisyon, kundi sa bawat gawaing pinagbubuhusan mo ng sipag kahit walang nakatingin—lalo na kapag ginagawa mo ito nang may malasakit sa kapwa. Ano ang pinatutunayan nito?',
    options: [
      'Tapat na dedikasyon at malasakit sa serbisyo',
      'Mabilis na pagtapos ng mga laro',
      'Tahimik na pagtatago ng mga plano',
      'Sanay na galing sa pagpipinta',
    ],
    correctIndex: 0,
    hint: 'Iniisip ni Ate Lei ang pagiging reliable, masipag, at pusong ibinibigay mo sa community work!',
    successMessage: 'Deserve mo ’yan 100%! Eto na ang World Vision Star Pin!',
  },
};

export function getRiddleForMilestone(milestoneId: number): MilestoneRiddle | undefined {
  return MILESTONE_RIDDLES[milestoneId];
}

export function shouldAskRiddleBeforeItem(milestone: Milestone): boolean {
  if (milestone.completed || !milestone.inventoryItem) return false;
  return Boolean(getRiddleForMilestone(milestone.id));
}

export function evaluateRiddleAnswer(
  riddle: MilestoneRiddle,
  selectedIndex: number
): { isCorrect: boolean; feedback: string } {
  if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= riddle.options.length) {
    return {
      isCorrect: false,
      feedback: `Pumili ng valid answer! Hint: ${riddle.hint}`,
    };
  }

  if (selectedIndex === riddle.correctIndex) {
    return {
      isCorrect: true,
      feedback: riddle.successMessage,
    };
  }

  return {
    isCorrect: false,
    feedback: `Oops, hindi ’yan! Hint: ${riddle.hint}`,
  };
}
