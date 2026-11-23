import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { api, describeApiError } from "../api/client";
import { Page, ReservationOut, ReservationStatus } from "../api/types";

export function BookingsScreen(): JSX.Element {
  const [bookings, setBookings] = useState<ReservationOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Reschedule state
  const [rescheduleTarget, setRescheduleTarget] = useState<ReservationOut | null>(null);

  const fetchBookings = useCallback(async () => {
    setError(null);
    try {
      const data = await api<Page<ReservationOut>>("/parking-reservations");
      setBookings(data.items);
    } catch (err) {
      setError(describeApiError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  // Status transitions: Never DELETE, strictly POST status
  const handleTransition = async (id: string, toStatus: ReservationStatus) => {
    setBusyId(id);
    try {
      await api<ReservationOut>(`/parking-reservations/${id}/status`, {
        method: "POST",
        body: { to_status: toStatus },
      });
      fetchBookings();
    } catch (err) {
      Alert.alert("Action Failed", describeApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  // Reschedule handler
  const handleConfirmReschedule = async (extensionMins: number) => {
    if (!rescheduleTarget) return;
    const oldStart = new Date(rescheduleTarget.start);
    const oldEnd = new Date(rescheduleTarget.end);
    const newStart = new Date(oldStart.getTime() + extensionMins * 60000);
    const newEnd = new Date(oldEnd.getTime() + extensionMins * 60000);

    setBusyId(rescheduleTarget.id);
    setRescheduleTarget(null);
    try {
      await api<ReservationOut>(`/parking-reservations/${rescheduleTarget.id}/schedule`, {
        method: "PUT",
        body: {
          start: newStart.toISOString(),
          end: newEnd.toISOString(),
        },
      });
      fetchBookings();
      Alert.alert("Success", "Reservation rescheduled successfully.");
    } catch (err) {
      Alert.alert("Reschedule Conflict", describeApiError(err));
    } finally {
      setBusyId(null);
    }
  };

  const getStatusColor = (status: ReservationStatus) => {
    switch (status) {
      case "confirmed":
        return { bg: "#0369A1", text: "#E0F2FE" };
      case "checked_in":
        return { bg: "#0D9488", text: "#CCFBF1" };
      case "in_progress":
        return { bg: "#16A34A", text: "#DCFCE7" };
      case "completed":
        return { bg: "#334155", text: "#94A3B8" };
      case "cancelled":
      case "expired":
      case "no_show":
        return { bg: "#450A0A", text: "#FCA5A5" };
      default:
        return { bg: "#1E293B", text: "#E2E8F0" };
    }
  };

  const renderBooking = ({ item }: { item: ReservationOut }) => {
    const statusTheme = getStatusColor(item.status);
    const isBusy = busyId === item.id;
    const startStr = new Date(item.start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const endStr = new Date(item.end).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const dateStr = new Date(item.start).toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    });

    const isTerminal = ["completed", "cancelled", "no_show", "expired"].includes(item.status);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View>
            <Text style={styles.referenceText}>{item.reference}</Text>
            <Text style={styles.bayText}>Bay: {item.bay_id} • Vehicle: {item.vehicle_category}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: statusTheme.bg }]}>
            <Text style={[styles.statusBadgeText, { color: statusTheme.text }]}>
              {item.status.replace("_", " ").toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={styles.timeBox}>
          <Text style={styles.timeDate}>{dateStr}</Text>
          <Text style={styles.timeHours}>
            {startStr} – {endStr}
          </Text>
        </View>

        {/* Lifecycle Action Buttons */}
        {!isTerminal && (
          <View style={styles.actionRow}>
            {item.status === "confirmed" && (
              <>
                <TouchableOpacity
                  style={[styles.btn, styles.btnPrimary]}
                  onPress={() => handleTransition(item.id, "checked_in")}
                  disabled={isBusy}
                >
                  <Text style={styles.btnText}>Check In</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btn, styles.btnOutline]}
                  onPress={() => setRescheduleTarget(item)}
                  disabled={isBusy}
                >
                  <Text style={styles.btnOutlineText}>Reschedule</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btn, styles.btnDanger]}
                  onPress={() => handleTransition(item.id, "cancelled")}
                  disabled={isBusy}
                >
                  <Text style={styles.btnDangerText}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}

            {item.status === "checked_in" && (
              <>
                <TouchableOpacity
                  style={[styles.btn, styles.btnSuccess]}
                  onPress={() => handleTransition(item.id, "in_progress")}
                  disabled={isBusy}
                >
                  <Text style={styles.btnText}>Start Parking</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btn, styles.btnDanger]}
                  onPress={() => handleTransition(item.id, "cancelled")}
                  disabled={isBusy}
                >
                  <Text style={styles.btnDangerText}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}

            {item.status === "in_progress" && (
              <TouchableOpacity
                style={[styles.btn, styles.btnSuccess]}
                onPress={() => handleTransition(item.id, "completed")}
                disabled={isBusy}
              >
                <Text style={styles.btnText}>Complete & Depart</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {error && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>⚠️ {error}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#0284C7" />
          <Text style={styles.loadingText}>Fetching your parking reservations...</Text>
        </View>
      ) : (
        <FlatList
          data={bookings}
          keyExtractor={(item) => item.id}
          renderItem={renderBooking}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                fetchBookings();
              }}
              tintColor="#0284C7"
            />
          }
          ListEmptyComponent={
            <View style={styles.centerContainer}>
              <Text style={styles.emptyTitle}>No Active Reservations</Text>
              <Text style={styles.emptySub}>
                Explore nearby zones on the Map tab to book your legal parking bay in advance.
              </Text>
            </View>
          }
        />
      )}

      {/* Reschedule Modal */}
      <Modal visible={!!rescheduleTarget} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Reschedule Parking Slot</Text>
            <Text style={styles.modalSub}>
              Shift your booking window. The system verifies anti-overlap constraints across all bays.
            </Text>

            <View style={styles.modalOptions}>
              <TouchableOpacity
                style={styles.modalOptBtn}
                onPress={() => handleConfirmReschedule(30)}
              >
                <Text style={styles.modalOptText}>+30 Minutes</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalOptBtn}
                onPress={() => handleConfirmReschedule(60)}
              >
                <Text style={styles.modalOptText}>+1 Hour</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.modalOptBtn}
                onPress={() => handleConfirmReschedule(120)}
              >
                <Text style={styles.modalOptText}>+2 Hours</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.modalCancelBtn}
              onPress={() => setRescheduleTarget(null)}
            >
              <Text style={styles.modalCancelText}>Dismiss</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0F172A",
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: "#1E293B",
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#334155",
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  referenceText: {
    fontSize: 16,
    fontWeight: "800",
    color: "#F8FAFC",
  },
  bayText: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  timeBox: {
    backgroundColor: "#0F172A",
    borderRadius: 8,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#334155",
  },
  timeDate: {
    fontSize: 11,
    color: "#94A3B8",
    fontWeight: "600",
  },
  timeHours: {
    fontSize: 15,
    fontWeight: "800",
    color: "#38BDF8",
    marginTop: 2,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  btn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimary: {
    backgroundColor: "#0284C7",
  },
  btnSuccess: {
    backgroundColor: "#16A34A",
  },
  btnOutline: {
    backgroundColor: "#334155",
    borderWidth: 1,
    borderColor: "#475569",
  },
  btnDanger: {
    backgroundColor: "rgba(239, 68, 68, 0.15)",
    borderWidth: 1,
    borderColor: "#EF4444",
  },
  btnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  btnOutlineText: {
    color: "#E2E8F0",
    fontSize: 12,
    fontWeight: "600",
  },
  btnDangerText: {
    color: "#FCA5A5",
    fontSize: 12,
    fontWeight: "600",
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 30,
  },
  loadingText: {
    color: "#94A3B8",
    marginTop: 10,
    fontSize: 13,
  },
  emptyTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 6,
  },
  emptySub: {
    color: "#64748B",
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
  },
  errorBox: {
    backgroundColor: "#450A0A",
    padding: 10,
    margin: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#991B1B",
  },
  errorText: {
    color: "#FCA5A5",
    fontSize: 12,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: "#1E293B",
    borderRadius: 16,
    padding: 20,
    width: "100%",
    maxWidth: 360,
    borderWidth: 1,
    borderColor: "#334155",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#F8FAFC",
  },
  modalSub: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 16,
  },
  modalOptions: {
    gap: 8,
  },
  modalOptBtn: {
    backgroundColor: "#0F172A",
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#0284C7",
    alignItems: "center",
  },
  modalOptText: {
    color: "#38BDF8",
    fontWeight: "700",
    fontSize: 14,
  },
  modalCancelBtn: {
    marginTop: 14,
    paddingVertical: 8,
    alignItems: "center",
  },
  modalCancelText: {
    color: "#94A3B8",
    fontSize: 13,
  },
});
