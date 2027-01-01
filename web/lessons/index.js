/**
 * File: index.js
 * Purpose: All lessons in order.
 * Author: Colile
 */
import { Refusal } from "../server/problem.js";
import { first } from "./first.js";
import { second } from "./second.js";

export const lessons = [...first, ...second];

/** What the list of lessons shows. Output: a list of { id, title, summary }. */
export const lessonList = () => lessons.map(({ id, title, summary }) => ({ id, title, summary }));

/** Find a lesson. Inputs: its id. Output: the lesson with its number and the id of the next one. */
export function findLesson(id) {
  const place = lessons.findIndex((lesson) => lesson.id === id);
  if (place < 0) throw new Refusal(404, "There is no lesson with this name.");
  return { ...lessons[place], number: place + 1, of: lessons.length, next: lessons[place + 1]?.id ?? null };
}
