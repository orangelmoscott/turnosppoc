const DAYS_MONDAY_FIRST = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'] as const;

export function parseDateUTC(dateStr: string): Date {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

export function formatDayName(dateStr: string): string {
    return parseDateUTC(dateStr).toLocaleDateString('es-ES', {
        weekday: 'long',
        timeZone: 'UTC',
    });
}

export function formatLongDate(dateStr: string): string {
    return parseDateUTC(dateStr).toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'long',
        timeZone: 'UTC',
    });
}

export function formatShortNumericDate(dateStr: string): string {
    const [year, month, day] = dateStr.split('-').map(Number);
    return `${day}/${month}/${year}`;
}

export function getDayNameMondayFirst(dateStr: string): string {
    const dayIndex = parseDateUTC(dateStr).getUTCDay(); // 0=Domingo, 1=Lunes...
    const correctedIndex = dayIndex === 0 ? 6 : dayIndex - 1;
    return DAYS_MONDAY_FIRST[correctedIndex];
}

export function getMonthName(month: number, year: number): string {
    return new Date(Date.UTC(year, month - 1, 1, 12, 0, 0)).toLocaleString('es-ES', {
        month: 'long',
        timeZone: 'UTC',
    });
}

export function getMonthRange(month: number, year: number): {
    startStr: string;
    endStr: string;
    daysInMonth: number;
} {
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const monthStr = String(month).padStart(2, '0');
    return {
        startStr: `${year}-${monthStr}-01`,
        endStr: `${year}-${monthStr}-${String(daysInMonth).padStart(2, '0')}`,
        daysInMonth,
    };
}
