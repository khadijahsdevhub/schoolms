import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { EMPTY, expand, map, reduce, timeout } from 'rxjs';
import { apiConfig } from '../../../../core/config/api.config';

export interface TranscriptCourse {
  courseId: number;
  courseCode: string;
  courseName: string;
  creditUnits: number;
  score: number;
  grade: string;
  gradePoint: number;
}

export interface TranscriptSemester {
  semesterId: number;
  semesterName: string;
  academicSessionName: string;
  attemptedCredits: number;
  earnedCredits: number;
  gpa: number;
  courses: TranscriptCourse[];
}

interface Transcript {
  studentId: number;
  studentName: string;
  matricNumber: string;
  programmeName: string;
  totalAttemptedCredits: number;
  totalEarnedCredits: number;
  cgpa: number;
  semesters: TranscriptSemester[];
  page: number;
  totalPages: number;
}

@Injectable({
  providedIn: 'root',
})
export class StudentTranscriptService {
  constructor(private readonly http: HttpClient) {}

  get(studentId: number) {
    const load = (page: number) => this.http.get<Transcript>(
      `${apiConfig.baseUrl}/transcripts/students/${studentId}`, { params: { page, pageSize: 100 } },
    ).pipe(timeout(15000), map(result => {
      if (result.page !== page || !Array.isArray(result.semesters)) throw new Error('Unexpected transcript response.');
      return result;
    }));
    return load(1).pipe(
      expand(page => page.page < page.totalPages ? load(page.page + 1) : EMPTY),
      reduce((first, page) => ({ ...first, semesters: [...first.semesters, ...page.semesters] })),
    );
  }
}
