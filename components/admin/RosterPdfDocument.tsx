/* eslint-disable jsx-a11y/alt-text */
"use client"
import React from 'react';
import { Page, Text, View, Document, StyleSheet, Font } from '@react-pdf/renderer';

// --- ESTILOS DEL PDF ---
const styles = StyleSheet.create({
    page: { padding: 20, flexDirection: 'column', backgroundColor: '#FFFFFF' },
    header: { fontSize: 18, marginBottom: 10, textAlign: 'center', fontWeight: 'bold' },

    // Contenedor del día (Bloque completo Lunes, Martes...)
    daySection: { marginBottom: 15, break: false }, // break: false intenta no partir la tabla

    // Estructura de Tabla
    tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#000', borderLeftWidth: 1, borderLeftColor: '#000' },

    // Celdas
    headerCell: { padding: 4, borderRightWidth: 1, borderRightColor: '#000', alignItems: 'center', justifyContent: 'center' },
    dataCell: { padding: 2, borderRightWidth: 1, borderRightColor: '#000', flexGrow: 1, flexBasis: 0 },

    // Textos
    dayTitle: { fontSize: 12, fontWeight: 'bold', color: 'white', padding: 5, textAlign: 'center' },
    dateText: { fontSize: 10, fontWeight: 'bold' },
    timeText: { fontSize: 9, fontWeight: 'bold' },
    locationText: { fontSize: 8, fontStyle: 'italic', marginBottom: 2 },

    // Nombres
    volunteerName: { fontSize: 8, marginBottom: 1, textAlign: 'center' },
    captainName: { fontSize: 8, fontWeight: 'bold', marginBottom: 1, textAlign: 'center', backgroundColor: '#e0e0e0', paddingVertical: 1 },

    // Columna Izquierda (Info Turno)
    infoCol: { width: 80, backgroundColor: '#f0f0f0', justifyContent: 'center' },
});

// Colores según tus imágenes
const DAY_COLORS: Record<string, string> = {
    'Lunes': '#40E0D0',     // Turquesa
    'Martes': '#4169E1',    // Azul Real
    'Miércoles': '#32CD32', // Verde Lima
    'Jueves': '#708090',    // Gris Azulado
    'Viernes': '#FF69B4',   // Rosa (por si acaso)
    'Sábado': '#FFD700',    // Amarillo/Dorado
    'Domingo': '#FF4500',   // Naranja Rojizo
};

// Tipos de datos (igual que en tu proyecto)
type Shift = {
    id: string; date: string; start_time: string; end_time: string;
    locations: { name: string } | null;
    shift_assignments: {
        id: number;
        is_captain: boolean;
        volunteer: { full_name: string };
    }[];
};

interface Props {
    month: number;
    year: number;
    shifts: Shift[];
}

export const RosterPdfDocument = ({ month, year, shifts }: Props) => {

    // 1. LÓGICA DE AGRUPACIÓN (Transformar lista plana a Tabla por Días)
    const daysOfWeek = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

    // Estructura: { 'Lunes': { dates: ['2025-12-01', ...], slots: [ {time, location, shiftsByDate} ] } }
    const organizedData: any = {};

    daysOfWeek.forEach(day => {
        // Filtrar turnos de este día de la semana
        const dayShifts = shifts.filter(s => {
            const date = new Date(s.date);
            // Ajuste UTC para obtener el día correcto
            const dayIndex = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).getUTCDay();
            // 0=Domingo, 1=Lunes... El array daysOfWeek empieza en Lunes(0) para visualización
            // Mapeo manual: Domingo(0) -> 6, Lunes(1) -> 0
            const correctedIndex = dayIndex === 0 ? 6 : dayIndex - 1;
            return daysOfWeek[correctedIndex] === day;
        });

        if (dayShifts.length === 0) return;

        // Obtener todas las fechas únicas de este día en el mes (Columnas)
        const uniqueDates = Array.from(new Set(dayShifts.map(s => s.date))).sort();

        // Identificar "Tipos de Turno" (Filas: Misma hora y lugar)
        const uniqueSlots = new Map();
        dayShifts.forEach(s => {
            const key = `${s.start_time}-${s.locations?.name || 'Gen'}`;
            if (!uniqueSlots.has(key)) {
                uniqueSlots.set(key, { start: s.start_time, end: s.end_time, location: s.locations?.name });
            }
        });

        // Construir filas
        const rows: any[] = [];
        uniqueSlots.forEach((slotInfo, key) => {
            const rowData: any = { ...slotInfo, shiftsByDate: {} };

            uniqueDates.forEach(date => {
                // Buscar el turno específico para esta fecha y este slot
                const match = dayShifts.find(s =>
                    s.date === date &&
                    s.start_time === slotInfo.start &&
                    (s.locations?.name || 'Gen') === (slotInfo.location || 'Gen')
                );
                rowData.shiftsByDate[date] = match;
            });
            rows.push(rowData);
        });

        // Ordenar filas por hora
        rows.sort((a, b) => a.start.localeCompare(b.start));

        organizedData[day] = { dates: uniqueDates, rows };
    });

    // Formatear mes
    const monthName = new Date(year, month - 1).toLocaleString('es-ES', { month: 'long' }).toUpperCase();

    return (
        <Document>
            <Page size="A4" orientation="landscape" style={styles.page}>
                <Text style={styles.header}>CUADRANTE DE TURNOS - {monthName} {year}</Text>

                {daysOfWeek.map(dayName => {
                    const data = organizedData[dayName];
                    if (!data) return null;

                    const bgColor = DAY_COLORS[dayName] || '#ccc';

                    return (
                        <View key={dayName} style={styles.daySection} wrap={false}>
                            {/* CABECERA DEL DÍA (LUNES, MARTES...) */}
                            <View style={{ backgroundColor: bgColor, borderTopLeftRadius: 4, borderTopRightRadius: 4 }}>
                                <Text style={styles.dayTitle}>{dayName.toUpperCase()}</Text>
                            </View>

                            {/* CABECERA DE FECHAS (COLUMNAS) */}
                            <View style={[styles.tableRow, { borderTopWidth: 1, borderTopColor: '#000', backgroundColor: '#eaeaea' }]}>
                                <View style={[styles.headerCell, styles.infoCol]}>
                                    <Text style={styles.dateText}>TURNO</Text>
                                </View>
                                {data.dates.map((date: string) => (
                                    <View key={date} style={[styles.headerCell, { flexGrow: 1, flexBasis: 0 }]}>
                                        <Text style={styles.dateText}>
                                            {new Date(date).getDate()}/{new Date(date).getMonth() + 1}/{new Date(date).getFullYear()}
                                        </Text>
                                    </View>
                                ))}
                            </View>

                            {/* FILAS DE DATOS */}
                            {data.rows.map((row: any, idx: number) => (
                                <View key={idx} style={styles.tableRow}>
                                    {/* Celda Info (Izquierda) */}
                                    <View style={[styles.headerCell, styles.infoCol]}>
                                        <Text style={styles.timeText}>{row.start.slice(0, 5)} a {row.end.slice(0, 5)}</Text>
                                        <Text style={styles.locationText}>{row.location}</Text>
                                    </View>

                                    {/* Celdas de Personas (Derecha) */}
                                    {data.dates.map((date: string) => {
                                        const shift = row.shiftsByDate[date];
                                        return (
                                            <View key={date} style={styles.dataCell}>
                                                {shift ? (
                                                    <View>
                                                        {/* Capitanes Primero */}
                                                        {shift.shift_assignments
                                                            .filter((a: any) => a.is_captain)
                                                            .map((a: any) => (
                                                                a.id !== null && <Text key={a.id} style={styles.captainName}>{a.volunteer?.full_name}</Text>

                                                            ))
                                                        }
                                                        {/* Voluntarios Después */}
                                                        {shift.shift_assignments
                                                            .filter((a: any) => !a.is_captain)
                                                            .map((a: any) => (
                                                                <Text key={a.id} style={styles.volunteerName}>{a.volunteer?.full_name}</Text>
                                                            ))
                                                        }
                                                    </View>
                                                ) : (
                                                    <Text style={{ fontSize: 8, color: '#ccc', textAlign: 'center' }}>-</Text>
                                                )}
                                            </View>
                                        );
                                    })}
                                </View>
                            ))}
                        </View>
                    );
                })}
            </Page>
        </Document>
    );
};