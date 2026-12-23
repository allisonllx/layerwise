import type { ComponentType, ReactNode } from 'react';

export interface Chapter {
  id: string;
  label: string;
  title: ReactNode;
  intro: ReactNode;
  tryThis: string;
  Lab: ComponentType;
  takeaway: string;
  explain: string;
  caption: string;
  next?: string;
  deeper: ReactNode;
}
export interface SystemLesson {
  chapters: Chapter[];
  practice?: ReactNode;
  sources: [string, string][];
}
