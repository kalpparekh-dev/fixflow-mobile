import { useCallback, useEffect, useState } from "react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import {
  AlertBanner,
  BrandHeader,
  Card,
  ChipOption,
  EmptyState,
  FormField,
  LoadingState,
  PrimaryButton,
  PriorityBadge,
  StatusBadge,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Radii } from "@/constants/theme";
import {
  assignTechnicianAction,
  fetchComplaintDetail,
  respondToAssignmentAction,
  submitReporterFeedbackAction,
  transitionComplaintStatusAction,
  uploadComplaintMediaFile,
  type ComplaintDetail,
} from "@/lib/fixflow-service";
import {
  extractSafeErrorMessage,
  formatBytes,
  formatShortDateTime,
  inferMediaMimeType,
  MAX_ATTACHMENT_BYTES,
} from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

const TECHNICIAN_NEXT_STATUSES: Record<
  string,
  { value: string; label: string }[]
> = {
  assigned: [
    { value: "in_progress", label: "Start Work" },
    { value: "awaiting_confirmation", label: "Ready for Verification" },
    { value: "resolved", label: "Mark Resolved" },
  ],
  reopened: [
    { value: "in_progress", label: "Resume Work" },
    { value: "awaiting_confirmation", label: "Ready for Verification" },
    { value: "resolved", label: "Mark Resolved" },
  ],
  in_progress: [
    { value: "awaiting_confirmation", label: "Request Verification" },
    { value: "resolved", label: "Mark Resolved" },
  ],
  awaiting_confirmation: [{ value: "resolved", label: "Mark Resolved" }],
};

const ADMIN_STATUSES = [
  "open",
  "assigned",
  "in_progress",
  "awaiting_confirmation",
  "resolved",
  "closed",
  "reopened",
];

function SignedPhotoCard({
  uri,
  label,
  meta,
}: {
  uri: string | null;
  label: string;
  meta: string;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <Card style={styles.attachmentCard}>
      {uri && !failed ? (
        <Image
          source={{ uri }}
          style={styles.attachmentImg}
          contentFit="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <View style={styles.attachmentFallback}>
          <Text style={styles.attachmentFallbackText}>
            Preview unavailable
          </Text>
        </View>
      )}
      <Text style={styles.attachmentType}>
        {label === "repair_evidence" ? "Repair Evidence" : "Complaint Photo"}
      </Text>
      <Text style={styles.attachmentMeta}>{meta}</Text>
    </Card>
  );
}

export default function ComplaintDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const complaintId = Array.isArray(id) ? id[0] : id;
  const { profile, user } = useAuth();

  const [detail, setDetail] = useState<ComplaintDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Technician & admin controls
  const [noteMessage, setNoteMessage] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [selectedTechId, setSelectedTechId] = useState<string>("");
  const [assignNotes, setAssignNotes] = useState("");

  // Reporter feedback controls
  const [rating, setRating] = useState<number>(5);
  const [feedbackComment, setFeedbackComment] = useState("");

  const orgId = profile?.organizationId;
  const role = profile?.role;
  const userId = user?.id;

  const loadDetail = useCallback(
    async (isRefresh = false) => {
      if (!complaintId || !orgId || !role || !userId) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchComplaintDetail({
          complaintId,
          organizationId: orgId,
          role,
          userId,
        });
        setDetail(res);
        if (res?.activeAssignment?.technicianId) {
          setSelectedTechId(res.activeAssignment.technicianId);
        }
      } catch (err) {
        setErrorMsg(
          extractSafeErrorMessage(err, "Unable to load complaint details.")
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [complaintId, orgId, role, userId]
  );

  useEffect(() => {
    void Promise.resolve().then(() => loadDetail());
  }, [loadDetail]);

  async function runAction(fn: () => Promise<void>, doneMessage: string) {
    if (busyAction) return;
    setBusyAction(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await fn();
      setSuccessMsg(doneMessage);
      setNoteMessage("");
      setAssignNotes("");
      setFeedbackComment("");
      await loadDetail(true);
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err));
    } finally {
      setBusyAction(false);
    }
  }

  async function handleUploadEvidence(
    attachmentType: "complaint_photo" | "repair_evidence"
  ) {
    if (!detail || busyAction) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorMsg("Photo library permission is required to upload evidence.");
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: false,
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;

    const asset = res.assets[0];
    const mimeType = inferMediaMimeType(
      asset.mimeType,
      asset.fileName ?? asset.uri
    );
    if (!mimeType) {
      setErrorMsg("Use a valid JPEG, PNG, WEBP, or HEIC photo.");
      return;
    }
    const sizeBytes = asset.fileSize ?? 1024;
    if (sizeBytes > MAX_ATTACHMENT_BYTES) {
      setErrorMsg("Image exceeds the 10 MB size limit.");
      return;
    }

    await runAction(
      () =>
        uploadComplaintMediaFile({
          complaintId: detail.id,
          attachmentType,
          uri: asset.uri,
          mimeType,
          sizeBytes,
        }),
      attachmentType === "repair_evidence"
        ? "Repair evidence uploaded."
        : "Photo uploaded."
    );
  }

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message="Loading ticket details..." />
      </ScreenContainer>
    );
  }

  if (!detail || !profile || !user) {
    return (
      <ScreenContainer>
        <BrandHeader title="Complaint Unavailable" />
        <EmptyState
          title="Not Found or Restricted"
          description={
            errorMsg ??
            "This complaint does not exist or is no longer assigned to your account."
          }
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const isAssignedTech =
    profile.role === "technician" &&
    detail.activeAssignment?.technicianId === user.id;
  const hasActiveTechWorkflow =
    isAssignedTech &&
    Boolean(detail.activeAssignment) &&
    ["accepted", "in_progress", "completed"].includes(
      detail.activeAssignment!.status
    );
  const techTransitions = hasActiveTechWorkflow
    ? TECHNICIAN_NEXT_STATUSES[detail.status] ?? []
    : [];
  const canTechEditOrUpload =
    hasActiveTechWorkflow &&
    ["assigned", "reopened", "in_progress", "awaiting_confirmation"].includes(
      detail.status
    );
  const canReporterVerify =
    profile.role === "reporter" &&
    detail.isReporterOwner &&
    ["awaiting_confirmation", "resolved"].includes(detail.status) &&
    !detail.feedback;

  return (
    <ScreenContainer
      keyboardAware
      refreshing={refreshing}
      onRefresh={() => void loadDetail(true)}
    >
      <BrandHeader
        title={detail.ticketCode}
        subtitle={`Submitted ${formatShortDateTime(detail.createdAt)}`}
      />

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}
      {successMsg ? (
        <AlertBanner variant="success" message={successMsg} />
      ) : null}

      <Card style={styles.card}>
        <View style={styles.badgeRow}>
          <PriorityBadge priority={detail.priority} />
          <StatusBadge status={detail.status} />
        </View>

        <Text style={styles.title}>{detail.title}</Text>
        <Text style={styles.description}>{detail.description}</Text>

        <View style={styles.metaGrid}>
          <Text style={styles.metaItem}>
            Category: {detail.category.replace(/_/g, " ")}
          </Text>
          {detail.department ? (
            <Text style={styles.metaItem}>
              Department: {detail.department.name} ({detail.department.slaHours}h
              SLA)
            </Text>
          ) : null}
          {detail.locationLabel ? (
            <Text style={styles.metaItem}>Location: {detail.locationLabel}</Text>
          ) : null}
          {detail.dueAt ? (
            <Text style={styles.metaItem}>
              Target SLA: {formatShortDateTime(detail.dueAt)}
            </Text>
          ) : null}
          {detail.activeAssignment ? (
            <Text style={styles.metaItem}>
              Assigned: {detail.activeAssignment.technicianName} (
              {detail.activeAssignment.status})
            </Text>
          ) : null}
        </View>

        {detail.aiSummary ? (
          <View style={styles.aiBox}>
            <Text style={styles.aiHeading}>AI Triage Summary</Text>
            <Text style={styles.aiText}>{detail.aiSummary}</Text>
          </View>
        ) : null}
      </Card>

      {/* Technician assignment response */}
      {isAssignedTech &&
      detail.activeAssignment?.status === "pending" &&
      detail.status !== "resolved" &&
      detail.status !== "closed" ? (
        <Card variant="mint" style={styles.card}>
          <Text style={styles.sectionTitle}>Pending Assignment Offer</Text>
          <FormField
            label="Optional Notes"
            value={noteMessage}
            onChangeText={setNoteMessage}
            placeholder="Availability or decline reason..."
            editable={!busyAction}
          />
          <View style={styles.rowButtons}>
            <PrimaryButton
              label="Accept Task"
              loading={busyAction}
              onPress={() =>
                void runAction(
                  () =>
                    respondToAssignmentAction({
                      assignmentId: detail.activeAssignment!.id,
                      decision: "accept",
                      notes: noteMessage.trim() || undefined,
                    }),
                  "Assignment accepted."
                )
              }
              style={styles.flexOne}
            />
            <PrimaryButton
              label="Decline"
              variant="danger"
              disabled={busyAction}
              onPress={() =>
                void runAction(
                  () =>
                    respondToAssignmentAction({
                      assignmentId: detail.activeAssignment!.id,
                      decision: "decline",
                      notes: noteMessage.trim() || undefined,
                    }),
                  "Assignment declined."
                )
              }
              style={styles.flexOne}
            />
          </View>
        </Card>
      ) : null}

      {/* Technician active task progress + repair evidence */}
      {hasActiveTechWorkflow ? (
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Technician Progress</Text>
          {!canTechEditOrUpload ? (
            <AlertBanner
              variant="info"
              message={
                detail.status === "resolved" || detail.status === "closed"
                  ? `This complaint is ${detail.status}. Status changes and repair evidence uploads are locked.`
                  : `No technician actions are available while this complaint is "${detail.status.replace(/_/g, " ")}".`
              }
            />
          ) : (
            <>
              <FormField
                label="Progress Note"
                value={noteMessage}
                onChangeText={setNoteMessage}
                placeholder="Describe repair work or findings..."
                multiline
                editable={!busyAction}
              />

              <View style={styles.chipRow}>
                <ChipOption
                  label="Public Update"
                  selected={!isInternalNote}
                  onPress={() => setIsInternalNote(false)}
                />
                <ChipOption
                  label="Internal Staff Note"
                  selected={isInternalNote}
                  onPress={() => setIsInternalNote(true)}
                />
              </View>

              {techTransitions.length > 0 ? (
                <View style={styles.stackButtons}>
                  {techTransitions.map((step) => (
                    <PrimaryButton
                      key={step.value}
                      label={step.label}
                      loading={busyAction}
                      onPress={() =>
                        void runAction(
                          () =>
                            transitionComplaintStatusAction({
                              complaintId: detail.id,
                              nextStatus: step.value,
                              message: noteMessage.trim() || undefined,
                              isInternal: isInternalNote,
                            }),
                          `Status updated to ${step.label}.`
                        )
                      }
                    />
                  ))}
                </View>
              ) : null}

              <PrimaryButton
                label="Upload Repair Evidence Photo"
                variant="sage"
                disabled={busyAction}
                onPress={() => void handleUploadEvidence("repair_evidence")}
              />
            </>
          )}
        </Card>
      ) : null}

      {/* Admin technician assignment & workflow controls */}
      {profile.role === "admin" ? (
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Admin Dispatch & Status</Text>

          {detail.technicians.length > 0 ? (
            <View style={styles.subGroup}>
              <Text style={styles.subLabel}>Select Active Technician</Text>
              <View style={styles.chipRow}>
                {detail.technicians.map((tech) => (
                  <ChipOption
                    key={tech.id}
                    label={tech.fullName}
                    selected={selectedTechId === tech.id}
                    onPress={() => setSelectedTechId(tech.id)}
                  />
                ))}
              </View>
              <FormField
                label="Assignment Note (Optional)"
                value={assignNotes}
                onChangeText={setAssignNotes}
                placeholder="Priority instructions for technician..."
                editable={!busyAction}
              />
              <PrimaryButton
                label="Assign Technician"
                variant="sage"
                disabled={!selectedTechId || busyAction}
                loading={busyAction}
                onPress={() =>
                  void runAction(
                    () =>
                      assignTechnicianAction({
                        complaintId: detail.id,
                        technicianId: selectedTechId,
                        notes: assignNotes.trim() || undefined,
                      }),
                    "Technician assigned."
                  )
                }
              />
            </View>
          ) : null}

          <View style={styles.subGroup}>
            <Text style={styles.subLabel}>Override Complaint Status</Text>
            <FormField
              label="Status Note (Optional)"
              value={noteMessage}
              onChangeText={setNoteMessage}
              placeholder="Audit note for timeline..."
              editable={!busyAction}
            />
            <View style={styles.chipRow}>
              <ChipOption
                label="Public Update"
                selected={!isInternalNote}
                onPress={() => setIsInternalNote(false)}
              />
              <ChipOption
                label="Internal Note"
                selected={isInternalNote}
                onPress={() => setIsInternalNote(true)}
              />
            </View>
            <View style={styles.chipRow}>
              {ADMIN_STATUSES.filter((s) => s !== detail.status).map((s) => (
                <ChipOption
                  key={s}
                  label={s.replace(/_/g, " ")}
                  selected={false}
                  onPress={() =>
                    void runAction(
                      () =>
                        transitionComplaintStatusAction({
                          complaintId: detail.id,
                          nextStatus: s,
                          message: noteMessage.trim() || undefined,
                          isInternal: isInternalNote,
                        }),
                      `Status moved to ${s.replace(/_/g, " ")}.`
                    )
                  }
                />
              ))}
            </View>
          </View>
        </Card>
      ) : null}

      {/* Reporter verification & feedback */}
      {canReporterVerify ? (
        <Card variant="mint" style={styles.card}>
          <Text style={styles.sectionTitle}>Verify Resolution & Rate</Text>
          <View style={styles.chipRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <ChipOption
                key={star}
                label={`${star} ★`}
                selected={rating === star}
                onPress={() => setRating(star)}
              />
            ))}
          </View>
          <FormField
            label="Feedback Comment (Optional)"
            value={feedbackComment}
            onChangeText={setFeedbackComment}
            placeholder="Share confirmation notes or what still needs work..."
            multiline
            editable={!busyAction}
          />
          <View style={styles.rowButtons}>
            <PrimaryButton
              label="Confirm & Close"
              loading={busyAction}
              onPress={() =>
                void runAction(
                  () =>
                    submitReporterFeedbackAction({
                      complaintId: detail.id,
                      organizationId: profile.organizationId!,
                      rating,
                      resolvedConfirmed: true,
                      comment: feedbackComment,
                    }),
                  "Thank you! Ticket confirmed and closed."
                )
              }
              style={styles.flexOne}
            />
            <PrimaryButton
              label="Reopen Issue"
              variant="danger"
              disabled={busyAction}
              onPress={() =>
                void runAction(
                  () =>
                    submitReporterFeedbackAction({
                      complaintId: detail.id,
                      organizationId: profile.organizationId!,
                      rating,
                      resolvedConfirmed: false,
                      comment: feedbackComment,
                    }),
                  "Ticket reopened for follow-up."
                )
              }
              style={styles.flexOne}
            />
          </View>
        </Card>
      ) : null}

      {detail.feedback ? (
        <Card variant="cream" style={styles.card}>
          <Text style={styles.sectionTitle}>Reporter Verification</Text>
          <Text style={styles.metaItem}>
            Rating: {detail.feedback.rating}/5 ·{" "}
            {detail.feedback.resolvedConfirmed
              ? "Confirmed Resolved"
              : "Reopened"}
          </Text>
          {detail.feedback.comment ? (
            <Text style={styles.description}>{detail.feedback.comment}</Text>
          ) : null}
        </Card>
      ) : null}

      {/* Attachments (Private Signed URLs) */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle}>
            Attachments ({detail.attachments.length})
          </Text>
          {profile.role === "reporter" &&
          detail.isReporterOwner &&
          detail.status !== "closed" ? (
            <ChipOption
              label="+ Add Photo"
              selected={false}
              onPress={() => void handleUploadEvidence("complaint_photo")}
            />
          ) : null}
        </View>

        {detail.attachments.length === 0 ? (
          <Card>
            <Text style={styles.mutedText}>No attachments uploaded yet.</Text>
          </Card>
        ) : (
          <View style={styles.attachmentsGrid}>
            {detail.attachments.map((att) => (
              <SignedPhotoCard
                key={att.id}
                uri={att.signedUrl}
                label={att.attachmentType}
                meta={`${formatBytes(att.sizeBytes)} · ${formatShortDateTime(att.createdAt)}`}
              />
            ))}
          </View>
        )}
      </View>

      {/* Activity Timeline */}
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionTitle}>Activity Timeline</Text>
        {detail.timeline.length === 0 ? (
          <Card>
            <Text style={styles.mutedText}>No timeline entries recorded yet.</Text>
          </Card>
        ) : (
          detail.timeline.map((item) => (
            <Card
              key={item.id}
              variant={item.isInternal ? "cream" : "white"}
              style={styles.timelineCard}
            >
              <View style={styles.timelineTop}>
                <Text style={styles.timelineActor}>
                  {item.actorName}
                  {item.isInternal ? " · Internal Note" : ""}
                </Text>
                <Text style={styles.timelineTime}>
                  {formatShortDateTime(item.createdAt)}
                </Text>
              </View>
              {item.newStatus ? (
                <Text style={styles.statusTransition}>
                  {item.oldStatus
                    ? `${item.oldStatus.replace(/_/g, " ")} → ${item.newStatus.replace(/_/g, " ")}`
                    : `Status: ${item.newStatus.replace(/_/g, " ")}`}
                </Text>
              ) : null}
              <Text style={styles.timelineMsg}>{item.message}</Text>
            </Card>
          ))
        )}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    lineHeight: 26,
    color: FixFlowPalette.charcoal,
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: FixFlowPalette.charcoalMuted,
  },
  metaGrid: {
    gap: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: FixFlowPalette.lightGrey,
  },
  metaItem: {
    fontSize: 13,
    color: FixFlowPalette.charcoalMuted,
    textTransform: "capitalize",
  },
  aiBox: {
    backgroundColor: FixFlowPalette.paleMint,
    borderColor: FixFlowPalette.sage,
    borderWidth: 1,
    borderRadius: Radii.md,
    padding: 12,
    gap: 4,
  },
  aiHeading: {
    fontSize: 12,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  aiText: {
    fontSize: 13,
    lineHeight: 19,
    color: FixFlowPalette.charcoalMuted,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  subGroup: {
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: FixFlowPalette.lightGrey,
  },
  subLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: FixFlowPalette.charcoalMuted,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  rowButtons: {
    flexDirection: "row",
    gap: 10,
  },
  stackButtons: {
    gap: 8,
  },
  flexOne: {
    flex: 1,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mutedText: {
    fontSize: 13,
    color: FixFlowPalette.charcoalSubtle,
  },
  attachmentsGrid: {
    gap: 10,
  },
  attachmentCard: {
    gap: 6,
  },
  attachmentImg: {
    width: "100%",
    height: 190,
    borderRadius: Radii.md,
    backgroundColor: FixFlowPalette.lightGrey,
  },
  attachmentFallback: {
    width: "100%",
    height: 140,
    borderRadius: Radii.md,
    backgroundColor: FixFlowPalette.lightGrey,
    alignItems: "center",
    justifyContent: "center",
  },
  attachmentFallbackText: {
    fontSize: 13,
    color: FixFlowPalette.charcoalSubtle,
  },
  attachmentType: {
    fontSize: 13,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  attachmentMeta: {
    fontSize: 12,
    color: FixFlowPalette.charcoalSubtle,
  },
  timelineCard: {
    gap: 4,
  },
  timelineTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  timelineActor: {
    fontSize: 13,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  timelineTime: {
    fontSize: 11,
    color: FixFlowPalette.charcoalSubtle,
  },
  statusTransition: {
    fontSize: 12,
    fontWeight: "600",
    color: FixFlowPalette.sageDeep,
    textTransform: "capitalize",
  },
  timelineMsg: {
    fontSize: 14,
    lineHeight: 20,
    color: FixFlowPalette.charcoalMuted,
  },
});
