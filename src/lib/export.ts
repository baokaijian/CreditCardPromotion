import {
  ACTIVITY_TYPE_LABELS,
  ActivityIndexItem,
  BENEFIT_TYPE_LABELS,
  CHANNEL_LABELS,
  CONFIDENCE_LABELS,
  STATUS_LABELS,
} from '../types/activity';
import { formatAreaLabel } from './scope';

function escapeCsvCell(val: string | number | null | undefined): string {
  const str = val == null ? '' : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const CSV_HEADERS = [
  '活动ID',
  '银行代码',
  '发卡银行',
  '银行层级',
  '活动名称',
  '主类型',
  '全部类型',
  '适用卡种',
  '适配卡组织',
  '适用地区',
  '开始日期',
  '结束日期',
  '状态',
  '权益形式',
  '权益分（估算）',
  '亮点摘要',
  '参与渠道',
  '可信度',
  '主来源链接',
  '更新时间',
] as const;

/**
 * 导出为带 UTF-8 BOM 的 CSV（防止 Excel 中文乱码），包含 18 列
 */
export function toCSV(rows: ActivityIndexItem[]): string {
  const lines: string[] = [CSV_HEADERS.map(escapeCsvCell).join(',')];

  for (const row of rows) {
    const primaryType = ACTIVITY_TYPE_LABELS[row.activity_types[0]] ?? row.activity_types[0];
    const allTypes = row.activity_types.map((t) => ACTIVITY_TYPE_LABELS[t] ?? t).join(' / ');
    const channels = row.channel.map((c) => CHANNEL_LABELS[c] ?? c).join(' / ');
    const conf = `${row.confidence.level} - ${CONFIDENCE_LABELS[row.confidence.level].label}`;

    const cells = [
      row.id,
      row.issuer_code,
      row.issuer_name,
      row.issuer_tier,
      row.title,
      primaryType,
      allTypes,
      row.card_products.join(' / ') || '不限卡种',
      row.card_brands.join(' / ') || '不限',
      formatAreaLabel(row),
      row.start_date,
      row.is_long_term ? '长期有效' : row.end_date,
      STATUS_LABELS[row.status],
      BENEFIT_TYPE_LABELS[row.benefit.type],
      row.benefit.benefit_score == null ? '非数值权益' : row.benefit.benefit_score,
      row.summary,
      channels,
      conf,
      row.primary_source_url,
      row.updated_at.slice(0, 10),
    ];

    lines.push(cells.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadCSV(rows: ActivityIndexItem[], filename: string): void {
  const csv = toCSV(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
