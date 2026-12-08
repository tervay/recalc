import arm from '~/i18n/messages/zh-CN/arm';
import common from '~/i18n/messages/zh-CN/common';
import components from '~/i18n/messages/zh-CN/components';
import drivetrain from '~/i18n/messages/zh-CN/drivetrain';
import flywheel from '~/i18n/messages/zh-CN/flywheel';
import home from '~/i18n/messages/zh-CN/home';
import info from '~/i18n/messages/zh-CN/info';
import intake from '~/i18n/messages/zh-CN/intake';
import io from '~/i18n/messages/zh-CN/io';
import lib from '~/i18n/messages/zh-CN/lib';
import linear from '~/i18n/messages/zh-CN/linear';
import ratioFinder from '~/i18n/messages/zh-CN/ratioFinder';
import seo from '~/i18n/messages/zh-CN/seo';
import ui from '~/i18n/messages/zh-CN/ui';

/**
 * The Simplified Chinese message catalog, assembled from one fragment per
 * feature area so translators can work on disjoint files.
 *
 * Keys are the English source sentences, which doubles as the English
 * catalog; see `app/i18n/i18n.ts`.
 */
export const zhCN = {
  ...common,
  ...seo,
  ...home,
  ...info,
  ...drivetrain,
  ...linear,
  ...flywheel,
  ...arm,
  ...intake,
  ...ratioFinder,
  ...components,
  ...io,
  ...ui,
  ...lib,
};

export type MessageKey = keyof typeof zhCN;

/** Fragments, in precedence order, for the duplicate/conflict check. */
export const messageFragments: readonly (readonly [
  string,
  Record<string, string>,
])[] = [
  ['common', common],
  ['seo', seo],
  ['home', home],
  ['info', info],
  ['drivetrain', drivetrain],
  ['linear', linear],
  ['flywheel', flywheel],
  ['arm', arm],
  ['intake', intake],
  ['ratioFinder', ratioFinder],
  ['components', components],
  ['io', io],
  ['ui', ui],
  ['lib', lib],
];
