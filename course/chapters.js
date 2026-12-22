// The course: seven chapters in the order you would do the work.
import how from './lessons/fly.js';
import parts from './lessons/parts.js';
import choose from './lessons/choose.js';
import build from './lessons/build.js';
import connect from './lessons/connect.js';
import test from './lessons/test.js';
import fly from './lessons/field.js';

export const CHAPTERS = [how, parts, choose, build, connect, test, fly];
export const LESSONS = CHAPTERS.flatMap((chapter, i) => chapter.lessons.map((lesson) => ({ ...lesson, chapter, number: i + 1 })));
