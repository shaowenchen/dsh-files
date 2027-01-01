import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

test('selected files expose an Add to Tasks action when dshTasks is available', () => {
  for (const snippet of [
    "ctx.inject(['dshTasks'], (scope) => {",
    'let dshTasksService',
    'const getDshTasks = () => dshTasksService',
    'const tasksService = typeof getDshTasks === \'function\' ? getDshTasks() : undefined',
    'const canAddTodo = Boolean(tasksService && typeof tasksService.addTodo === \'function\')',
    "if (canAddTodo) {",
    "addItem('add-todo', t('panel.addTodoShort')",
    'void addSelectedToTasks(menu.path)',
    'await tasksService.addTodo({',
    'title: target',
    'note: absolutePath',
    "source: 'right-click'",
    "sessionId: lockedSessionId || undefined",
    "showNotice(added > 1 ? t('panel.addTodoAddedMany', { count: added }) : t('panel.addTodoAdded'))",
    "'panel.addTodo': '添加到待办'",
    "'panel.addTodo': 'Add to Tasks'",
    "'panel.addTodoFailed': '添加待办失败：{message}'",
    "'panel.addTodoFailed': 'Could not add task: {message}'",
  ]) {
    assert.ok(source.includes(snippet), `missing dshTasks menu integration: ${snippet}`)
  }
  assert.ok(source.includes('getDshTasks,'), 'the task service getter is passed to the file panels')
})
