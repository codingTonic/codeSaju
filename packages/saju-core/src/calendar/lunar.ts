/// <reference path="./lunar-javascript.d.ts" />
// 절기 시각·간지 계산은 lunar-javascript에 맡긴다. CommonJS 묶음이라 기본 내보내기로 받는다.
import lunar from "lunar-javascript";

export type { JieQi, Lunar } from "lunar-javascript";
export type Solar = import("lunar-javascript").Solar;

export const Solar = lunar.Solar;
