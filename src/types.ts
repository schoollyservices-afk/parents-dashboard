/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type Subject = 'Mathematics' | 'Science' | 'English' | 'Hindi' | 'Social Science' | 'Computer Science';

export type Priority = 'High' | 'Medium' | 'Low';

export interface Assignment {
  id: string;
  title: string;
  subject: Subject;
  dueDate: string;
  priority: Priority;
  completed: boolean;
  notes?: string;
  userId: string;
}

export interface GradeRecord {
  id: string;
  subject: Subject;
  assessment: string;
  marksObtained: number;
  maxMarks: number;
  grade: string;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late';

export interface AttendanceRecord {
  id: string;
  date: string;
  status: AttendanceStatus;
}

export type ViewMode = 'Student' | 'Parent';

export type DashboardTab = 'HOMEWORK' | 'ACADEMICS' | 'TIMETABLE' | 'FEES' | 'ARCHIVE' | 'REPORT';
