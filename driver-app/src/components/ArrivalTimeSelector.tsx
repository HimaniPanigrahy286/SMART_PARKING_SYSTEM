import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

interface ArrivalTimeSelectorProps {
  value: string | null; // ISO UTC or null for 'Now'
  onChange: (iso: string | null) => void;
  maxHorizonHours?: number;
}

interface PresetOption {
  label: string;
  offsetMinutes: number | null; // null represents "Now"
}

const PRESETS: PresetOption[] = [
  { label: "Now", offsetMinutes: null },
  { label: "+15m", offsetMinutes: 15 },
  { label: "+30m", offsetMinutes: 30 },
  { label: "+1h", offsetMinutes: 60 },
  { label: "+2h", offsetMinutes: 120 },
  { label: "+4h", offsetMinutes: 240 },
  { label: "+12h", offsetMinutes: 720 },
];

export const ArrivalTimeSelector: React.FC<ArrivalTimeSelectorProps> = ({
  value,
  onChange,
  maxHorizonHours = 168,
}) => {
  const [selectedLabel, setSelectedLabel] = useState<string>("Now");

  const handleSelectPreset = (preset: PresetOption) => {
    setSelectedLabel(preset.label);
    if (preset.offsetMinutes === null) {
      onChange(null);
    } else {
      const targetTime = new Date(Date.now() + preset.offsetMinutes * 60000);
      const maxAllowed = new Date(Date.now() + maxHorizonHours * 3600000);
      const clamped = targetTime > maxAllowed ? maxAllowed : targetTime;
      onChange(clamped.toISOString());
    }
  };

  const formatDisplayTime = (iso: string | null): string => {
    if (!iso) return "Immediate Arrival (Now)";
    try {
      const d = new Date(iso);
      return `Target: ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}, ${d.toLocaleDateString([], {
        month: "short",
        day: "numeric",
      })}`;
    } catch {
      return iso;
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>EXPECTED ARRIVAL</Text>
        <Text style={styles.currentTimeLabel}>{formatDisplayTime(value)}</Text>
      </View>

      <View style={styles.presetsRow}>
        {PRESETS.map((p) => {
          const isSelected = selectedLabel === p.label;
          return (
            <TouchableOpacity
              key={p.label}
              style={[styles.presetButton, isSelected && styles.presetButtonActive]}
              onPress={() => handleSelectPreset(p)}
              activeOpacity={0.7}
            >
              <Text style={[styles.presetText, isSelected && styles.presetTextActive]}>{p.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: "#1E293B",
    borderRadius: 12,
    padding: 12,
    marginVertical: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  title: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    letterSpacing: 0.5,
  },
  currentTimeLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#38BDF8",
  },
  presetsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  presetButton: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#334155",
    borderWidth: 1,
    borderColor: "#475569",
  },
  presetButtonActive: {
    backgroundColor: "#0284C7",
    borderColor: "#38BDF8",
  },
  presetText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#E2E8F0",
  },
  presetTextActive: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
