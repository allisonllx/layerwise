import type { ComponentType, ReactNode } from 'react';

import type { Question } from '../../components/prediction';

export interface Story {
  title: ReactNode;
  setup: ReactNode;
  options: readonly [string, string];
  responses: readonly [ReactNode, ReactNode];
  Visual: ComponentType<{ choice: 0 | 1 | null }>;
}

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
  story?: Story;
  transfer?: Question;
  practice?: ReactNode;
  sources: [string, string][];
}
