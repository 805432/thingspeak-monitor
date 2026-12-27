import type { ChannelConfig, FieldKey } from '../types/thingspeak';

export const ALL_FIELD_KEYS: FieldKey[] = [
  'field1',
  'field2',
  'field3',
  'field4',
  'field5',
  'field6',
  'field7',
  'field8',
];

export const STATION_PALETTE = [
  '#0284C7', // 宜蘭藍
  '#0D9488', // 三星青綠
  '#7C3AED', // 南澳靛紫
  '#EA580C', // 暖橘
  '#DB2777', // 洋紅
  '#2563EB', // 皇家藍
  '#059669', // 翡翠綠
  '#D97706', // 琥珀黃
];

export const DEFAULT_CHANNELS: ChannelConfig[] = [
  {
    id: '726135',
    alias: '宜蘭',
    subtitle: '宜蘭市區測站',
    tempField: 'field1',
    humidityField: 'field2',
    color: '#0284C7',
    isBuiltIn: true,
    enabled: true,
    order: 0,
  },
  {
    id: '1079893',
    alias: '三星',
    subtitle: '三星鄉（上將）測站',
    tempField: 'field1',
    humidityField: 'field2',
    color: '#0D9488',
    isBuiltIn: true,
    enabled: true,
    order: 1,
  },
  {
    id: '1248765',
    alias: '南澳',
    subtitle: '南澳鄉（真雨都）測站',
    tempField: 'field1',
    humidityField: 'field2',
    color: '#7C3AED',
    isBuiltIn: true,
    enabled: true,
    order: 2,
  },
];
