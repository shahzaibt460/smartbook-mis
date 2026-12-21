import type { Chapter } from '../types';

export interface ReaderPage {
  /** 0-based global page index */
  index: number;
  chapterIndex: number;
  chapterTitle: string;
  text: string;
  isChapterStart: boolean;
}

/** Split chapter paragraphs into screen-sized pages (~450 chars each). */
export function paginate(chapters: Chapter[]): ReaderPage[] {
  const pages: ReaderPage[] = [];
  if (!chapters || chapters.length === 0) {
    return [{ index: 0, chapterIndex: 0, chapterTitle: 'Chapter 1', text: 'No digital text is available for this listing yet.', isChapterStart: true }];
  }
  chapters.forEach((ch, ci) => {
    const paras = ch.paragraphs && ch.paragraphs.length ? ch.paragraphs : [''];
    let buffer = '';
    let firstInChapter = true;
    const flush = () => {
      if (buffer.trim()) {
        pages.push({ index: pages.length, chapterIndex: ci, chapterTitle: ch.title, text: buffer.trim(), isChapterStart: firstInChapter });
        firstInChapter = false;
        buffer = '';
      }
    };
    paras.forEach((p) => {
      if (buffer.length + p.length > 450 && buffer) flush();
      buffer = buffer ? `${buffer}\n\n${p}` : p;
      if (buffer.length >= 450) flush();
    });
    flush();
    if (firstInChapter) {
      pages.push({ index: pages.length, chapterIndex: ci, chapterTitle: ch.title, text: paras[0] || '', isChapterStart: true });
    }
  });
  return pages;
}
