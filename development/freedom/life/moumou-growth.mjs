// Isolated reference data: not imported by the game runtime, roster, or world clock.
const BOOK = 'https://www.jjwxc.net/onebook.php?novelid=3173202';
export const SOURCE_INDEX = Object.freeze({
  opening: Object.freeze({ url: BOOK + '&chapterid=1', locator: '第1章；晋江作品简介及编辑推荐' }),
  text: Object.freeze({ url: BOOK, locator: '晋江作者正文；行号以校对用纯文本版本为准' }),
  reunion: Object.freeze({ url: BOOK, locator: '第95章：重逢；前后正文交代此前经历' })
});

export const STORY_TEMPLATES = Object.freeze([
  Object.freeze({ id: 'story:moumou:jiang-tian', name: '江添', birthday: '01-27', canonBirthYear: null }),
  Object.freeze({ id: 'story:moumou:sheng-wang', name: '盛望', birthday: '12-04', canonBirthYear: null })
]);

const [J, S] = STORY_TEMPLATES.map(x => x.id);
const evidence = (source, locator) => [source, locator];
const anchor = (id, actors, label, source, offset = null, monthDay = null, ageAtEvent = null) =>
  ({ id, actors, label, source, offset, monthDay, ageAtEvent, canonAbsoluteDate: null });
const CANON = [
  anchor('sheng-moves-from-childhood-home', [S], '离开白马巷旧居', evidence('text', 'L95'), null, null, 5),
  anchor('sheng-mother-dies', [S], '母亲去世', evidence('text', 'L95'), null, null, 8),
  anchor('senior-year-two', [J, S], '附中高二理化A班；江添17岁，盛望16岁', evidence('opening', 'L57、L73、L172'), 0, '08-08'),
  anchor('sheng-turns-17', [S], '盛望满17岁', evidence('text', 'L8775'), 0, '12-04', 17),
  anchor('jiang-turns-18', [J], '江添满18岁', evidence('text', 'L11106、L11638'), 1, '01-27', 18),
  anchor('jiang-transfers', [J], '二月中旬转学', evidence('text', 'L11730'), 1),
  anchor('school-examination', [S], '原班三月初参加小高考', evidence('text', 'L11732'), 1),
  anchor('jiang-university', [J], '留学、提前毕业并直接申请博士', evidence('text', 'L11958–11959')),
  anchor('adult-reunion', [J, S], '成年后重逢；盛望已工作，江添参与研究合作', evidence('reunion', 'L11966–11972'))
];

export const INTERPRETATION_NOTES = Object.freeze([
  'H 是高二八月开篇所在的年份；原著未确定其公历年份，也没有提供两人的公历出生年。',
  '开篇的星期六属于原著；投影日期不承担重现原著星期的义务。',
  '五六年与六年多出现在不同叙事语境；重逢不锁定为恰好六年后，也不写入两人重逢年龄。',
  '游戏日历从1995年开始是运行设定，不提供H，不改变原著时间，也不修改现行截止日期。'
]);

// Optional simulation proposals. These are not evidence, default events or game writes.
export const GAME_ONLY_SCENARIOS = Object.freeze([
  Object.freeze({ id: 'simulation:moumou:school-life', label: '学习日程与同学互动', date: null }),
  Object.freeze({ id: 'simulation:moumou:future-work', label: '成年职业与城市行动', date: null })
]);

export function projectMoumouGrowth({ schoolYearH = null } = {}) {
  if (schoolYearH !== null && (!Number.isInteger(schoolYearH) || schoolYearH < 1 || schoolYearH > 9998)) {
    throw new RangeError('schoolYearH must be null or an integer from 1 to 9998');
  }
  return {
    schoolYearH,
    canonSchoolYearH: null,
    prototypeSchoolId: null,
    templates: STORY_TEMPLATES.map(x => ({ ...x })),
    canonAnchors: CANON.map(({ actors, source: [sourceKey, locator], ...event }) => ({
      ...event, actors: [...actors], kind: 'canon-relative', source: { ...SOURCE_INDEX[sourceKey], textLocator: locator },
      projectedGameDate: schoolYearH !== null && event.offset !== null && event.monthDay !== null
        ? String(schoolYearH + event.offset).padStart(4, '0') + '-' + event.monthDay
        : null
    })),
    gameOnlyScenarios: GAME_ONLY_SCENARIOS.map(x => ({ ...x, kind: 'simulation-only' }))
  };
}
