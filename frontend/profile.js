const RECORD_GROUPS = [
  ['outcrop', '露头记录', '露头编号'],
  ['stratum', '地层柱状', '柱状编号'],
  ['fossil', '化石采集', '化石编号'],
];

export function renderProfile(container, ledger, register) {
  const selected = (ledger.traverse ?? []).find(row => row.登记编号 === register);
  if (!selected || !register) {
    container.textContent = '未找到这个登记编号的踏勘路线。';
    return;
  }

  const heading = document.createElement('h3');
  heading.textContent = `${register} · ${selected.status}`;
  const limits = document.createElement('p');
  limits.textContent = `${selected.起点坐标} → ${selected.终点坐标}（${selected.路线长度}）`;
  const list = document.createElement('ul');
  for (const [key, label, field] of RECORD_GROUPS) {
    const records = (ledger[key] ?? []).filter(row => row.登记编号 === register);
    const row = document.createElement('li');
    row.textContent = records.length
      ? `${label}：${records.map(record => `${record[field]}（${record.status}）`).join('、')}`
      : `${label}：无关联记录`;
    list.append(row);
  }
  container.replaceChildren(heading, limits, list);
}
