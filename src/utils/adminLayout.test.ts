import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADMIN_WIDGETS,
  getLayoutStorageKey,
  mergeSavedLayout,
  moveWidgetByDelta,
  reorderWidgets,
  toggleWidgetCollapsed,
  toggleWidgetSize,
} from './adminLayout';

test('getLayoutStorageKey scopes layout per normalized admin email', () => {
  assert.equal(getLayoutStorageKey('CodeWrite.KPDev@gmail.com'), 'nextra_admin_layout_v1_codewrite.kpdev@gmail.com');
  assert.equal(getLayoutStorageKey(''), 'nextra_admin_layout_v1_owner');
});

test('mergeSavedLayout restores valid order, drops unknown ids, and appends missing widgets', () => {
  const merged = mergeSavedLayout([
    { id: 'recent_bookings', size: 'half', collapsed: true },
    { id: 'unknown_widget', size: 'full', collapsed: false },
    { id: 'recent_bookings', size: 'full', collapsed: false },
  ]);
  assert.equal(merged.length, DEFAULT_ADMIN_WIDGETS.length);
  assert.equal(merged[0].id, 'recent_bookings');
  assert.equal(merged[0].size, 'half');
  assert.equal(merged[0].collapsed, true);
  assert.equal(merged.filter((w) => w.id === 'recent_bookings').length, 1);
});

test('reorderWidgets and moveWidgetByDelta safely swap widget positions', () => {
  const reordered = reorderWidgets(DEFAULT_ADMIN_WIDGETS, 'recent_bookings', 'kpi_summary');
  assert.equal(reordered[0].id, 'recent_bookings');
  assert.equal(reordered[1].id, 'kpi_summary');

  const movedUp = moveWidgetByDelta(DEFAULT_ADMIN_WIDGETS, 'pipeline_chart', -1);
  assert.equal(movedUp[0].id, 'pipeline_chart');
  assert.equal(movedUp[1].id, 'kpi_summary');

  const unchanged = moveWidgetByDelta(DEFAULT_ADMIN_WIDGETS, 'kpi_summary', -1);
  assert.deepEqual(unchanged.map((w) => w.id), DEFAULT_ADMIN_WIDGETS.map((w) => w.id));
});

test('toggleWidgetSize and toggleWidgetCollapsed mutate target widget only', () => {
  const resized = toggleWidgetSize(DEFAULT_ADMIN_WIDGETS, 'kpi_summary');
  assert.equal(resized.find((w) => w.id === 'kpi_summary')?.size, 'half');
  assert.equal(resized.find((w) => w.id === 'pipeline_chart')?.size, 'half');

  const collapsed = toggleWidgetCollapsed(DEFAULT_ADMIN_WIDGETS, 'pipeline_chart');
  assert.equal(collapsed.find((w) => w.id === 'pipeline_chart')?.collapsed, true);
  assert.equal(collapsed.find((w) => w.id === 'kpi_summary')?.collapsed, false);
});
