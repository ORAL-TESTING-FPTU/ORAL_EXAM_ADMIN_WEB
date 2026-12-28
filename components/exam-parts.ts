type Subject = { id: string; code: string; name: string; feMinutes?: number | null; peMinutes?: number | null };

export function examChoices(subjects: Subject[]) {
  return subjects.flatMap((subject) => {
    const sameName = subject.name.trim().toUpperCase() === subject.code.trim().toUpperCase();
    const options = (['PE', 'FE'] as const).flatMap((part) => {
      const minutes = part === 'PE' ? subject.peMinutes : subject.feMinutes;
      return minutes ? [{ subject, value: subject.id + ':' + part, minutes,
        label: `${subject.code} · ${part} · ${minutes} phút`, secondaryLabel: sameName ? undefined : subject.name }] : [];
    });
    return options.length ? options : [{ subject, value: subject.id, minutes: 0, label: subject.name, secondaryLabel: sameName ? undefined : subject.code }];
  });
}
