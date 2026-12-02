export interface CurriculumSlot {
  level: number | null;
  studyYear: number | null;
  semesterPosition: number;
}

export type CourseClassification = 'Compulsory' | 'Elective';

export interface CurriculumBatch {
  level?: number;
  studyYear?: number;
  semesterPosition: number;
  courses: { courseId: number; classification: CourseClassification }[];
}

export interface CurriculumFields extends CurriculumSlot {
  courseId: number;
  classification: CourseClassification;
}

export interface CurriculumPlacement extends CurriculumFields {
  assignmentId: number;
  code: string;
  name: string;
  creditUnits: number;
}

export interface CurriculumResponse {
  isConfigured: boolean;
  availableLevels: number[];
  availableStudyYears: number[];
  availableSemesterPositions: number[];
  validSlots: CurriculumSlot[];
  courses: CurriculumPlacement[];
  totals: { courseCount: number; creditUnits: number };
}

export interface StudyPlanSlot {
  studyYear: number;
  semesterPosition: number;
}

export interface CourseCurriculumPlacement extends CurriculumSlot {
  programmeId: number;
  programmeName: string;
  programmeCode: string;
  assignmentId: number;
  classification: CourseClassification;
}

export function curriculumPeriod(slot: CurriculumSlot): string {
  return slot.level !== null ? `${slot.level} Level` : `Year ${slot.studyYear}`;
}

export function curriculumSemester(position: number): string {
  return position === 1 ? 'First semester' : 'Second semester';
}

export function sameCurriculumSlot(left: CurriculumSlot, right: CurriculumSlot): boolean {
  return left.level === right.level && left.studyYear === right.studyYear &&
    left.semesterPosition === right.semesterPosition;
}
