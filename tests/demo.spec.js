import { expect, test } from "@playwright/test";

test("От опроса до сохранённого достижения «Первый шаг»", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Подобрать другой урок" }).click();
  const quiz = page.locator("#quiz-form");
  for (const answer of ["Подготовиться к семинару", "Пробую впервые", "До 10 минут"]) {
    await quiz.getByText(answer, { exact: true }).click();
    await quiz.locator("#quiz-next").click();
  }

  const recommendation = page.locator('[data-panel="recommend"]');
  await expect(recommendation.locator('[data-track-icon="study"]')).toBeVisible();
  await expect(recommendation.locator("[data-recommend-title]")).toHaveText("Подготовка к семинару");
  await recommendation.getByRole("link", { name: "Открыть урок" }).click();
  const lesson = page.locator('[data-panel="lesson"]');
  await expect(lesson.locator("h1")).toHaveText("Подготовка к семинару");

  const topic = "Психология: эффект формулировки вопроса";
  const notes = "Две группы смотрели один и тот же ролик.";
  await lesson.locator("[data-topic]").fill(topic);
  await lesson.locator("[data-notes]").fill(notes);
  const prompt = lesson.locator("[data-workbench] .prompt-text");
  await expect(prompt).toContainText(topic);
  await expect(prompt).toContainText(notes);
  const expected = await prompt.textContent();
  await lesson.locator("[data-copy]").click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected);

  await lesson.getByRole("button", { name: "Завершить урок" }).click();
  const award = lesson.locator("[data-win-label]");
  await expect(award).toBeVisible();
  await expect(award).toContainText("Первый шаг");
  await page.reload();
  await expect(award).toBeVisible();
  await expect(award).toContainText("Первый шаг");
});
