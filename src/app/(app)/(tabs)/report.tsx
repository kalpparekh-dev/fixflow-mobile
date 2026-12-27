import { useCallback, useEffect, useState } from "react";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  AlertBanner,
  BrandHeader,
  Card,
  ChipOption,
  EmptyState,
  FormField,
  PrimaryButton,
} from "@/components/ui/fixflow-ui";
import { ScreenContainer } from "@/components/ui/screen-container";
import { FixFlowPalette, Radii, Spacing } from "@/constants/theme";
import { API_BASE_URL } from "@/lib/api-client";
import {
  createMobileComplaint,
  fetchDepartmentsAndLocations,
  requestAiClassification,
  uploadComplaintMediaFile,
  type DepartmentOption,
  type LocationOption,
} from "@/lib/fixflow-service";
import {
  extractSafeErrorMessage,
  FIELD_LIMITS,
  formatBytes,
  inferMediaMimeType,
  MAX_ATTACHMENT_BYTES,
  MAX_COMPOSER_PHOTOS,
  VALID_COMPLAINT_CATEGORIES,
  VALID_PRIORITIES,
} from "@/lib/validation";
import { useAuth } from "@/providers/auth-provider";

interface SelectedPhoto {
  uri: string;
  mimeType: string;
  sizeBytes: number;
  fileName: string;
}

export default function ReportComplaintScreen() {
  const { profile } = useAuth();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>("general");
  const [priority, setPriority] = useState<string>("medium");
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | null>(null);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);

  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdTicket, setCreatedTicket] = useState<{
    id: string;
    ticketCode: string;
    warnings: string[];
  } | null>(null);

  const orgId = profile?.organizationId;

  const loadOptions = useCallback(async () => {
    if (!orgId) return;
    try {
      const data = await fetchDepartmentsAndLocations(orgId);
      setDepartments(data.departments);
      setLocations(data.locations);
    } catch {
      // Optional dropdown lists fail gracefully without blocking complaint reporting
    }
  }, [orgId]);

  useEffect(() => {
    void Promise.resolve().then(() => loadOptions());
  }, [loadOptions]);

  if (profile?.role !== "reporter") {
    return (
      <ScreenContainer>
        <BrandHeader
          title="Reporter Access Only"
          subtitle="Switch to a reporter account to file facility complaints."
        />
        <EmptyState
          title="Role Restricted"
          description="Only organization reporters submit complaints from this tab."
          actionLabel="Return Home"
          onAction={() => router.replace("/(app)/(tabs)")}
        />
      </ScreenContainer>
    );
  }

  async function handlePickPhotos() {
    if (submitting) return;
    setErrorMsg(null);

    if (photos.length >= MAX_COMPOSER_PHOTOS) {
      setErrorMsg(`You can attach up to ${MAX_COMPOSER_PHOTOS} photos per complaint.`);
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorMsg(
        "Photo library permission is required to attach complaint images."
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_COMPOSER_PHOTOS - photos.length,
      quality: 0.85,
    });

    if (result.canceled || !result.assets?.length) {
      return;
    }

    const accepted: SelectedPhoto[] = [];
    for (const asset of result.assets) {
      if (photos.length + accepted.length >= MAX_COMPOSER_PHOTOS) break;

      const mimeType = inferMediaMimeType(
        asset.mimeType,
        asset.fileName ?? asset.uri
      );
      if (!mimeType) {
        setErrorMsg(
          "Skipped unsupported image format. Allowed: JPEG, PNG, WEBP, HEIC."
        );
        continue;
      }

      const sizeBytes = asset.fileSize ?? 0;
      if (sizeBytes > MAX_ATTACHMENT_BYTES) {
        setErrorMsg(
          `"${asset.fileName ?? "Selected photo"}" exceeds the 10 MB size limit.`
        );
        continue;
      }

      accepted.push({
        uri: asset.uri,
        mimeType,
        sizeBytes: sizeBytes > 0 ? sizeBytes : 1024,
        fileName: asset.fileName ?? `photo_${Date.now()}`,
      });
    }

    if (accepted.length > 0) {
      setPhotos((prev) => [...prev, ...accepted]);
    }
  }

  async function handleSuggestClassification() {
    if (aiLoading || submitting) return;
    setErrorMsg(null);
    setAiNote(null);

    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (
      cleanTitle.length < FIELD_LIMITS.titleMin ||
      cleanDesc.length < FIELD_LIMITS.descriptionMin
    ) {
      setErrorMsg(
        "Enter a short title and description before requesting AI category suggestions."
      );
      return;
    }

    setAiLoading(true);
    try {
      const suggestion = await requestAiClassification(cleanTitle, cleanDesc);
      if (!suggestion) {
        setAiNote(
          "AI triage requires EXPO_PUBLIC_API_BASE_URL with Bearer auth on the web server. Select category and priority manually below."
        );
        return;
      }
      setCategory(suggestion.category);
      setPriority(suggestion.priority);
      if (
        !departmentId &&
        suggestion.recommendedDepartment?.id &&
        departments.some((d) => d.id === suggestion.recommendedDepartment?.id)
      ) {
        setDepartmentId(suggestion.recommendedDepartment.id);
      }

      const deptLabel = suggestion.recommendedDepartment
        ? suggestion.recommendedDepartment.name
          ? ` · Department: ${suggestion.recommendedDepartment.name}`
          : " · Manual department selection recommended"
        : "";
      const rationale = suggestion.explanation
        ? ` — ${suggestion.explanation}`
        : ` — ${suggestion.summary}`;
      const advisory = suggestion.safetyAdvisory
        ? `\n${suggestion.safetyAdvisory}`
        : "";

      setAiNote(
        `${suggestion.usedAi ? "AI triage" : "Rule-based triage"} (${Math.round(suggestion.confidence * 100)}% confidence)${deptLabel}${rationale}${advisory}`
      );
    } catch (err) {
      setErrorMsg(
        extractSafeErrorMessage(err, "Unable to request AI suggestion.")
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function handleSubmit() {
    if (submitting) return;
    setErrorMsg(null);
    setCreatedTicket(null);

    const cleanTitle = title.trim();
    const cleanDesc = description.trim();

    if (
      cleanTitle.length < FIELD_LIMITS.titleMin ||
      cleanTitle.length > FIELD_LIMITS.titleMax
    ) {
      setErrorMsg(
        `Title must be ${FIELD_LIMITS.titleMin}–${FIELD_LIMITS.titleMax} characters.`
      );
      return;
    }
    if (
      cleanDesc.length < FIELD_LIMITS.descriptionMin ||
      cleanDesc.length > FIELD_LIMITS.descriptionMax
    ) {
      setErrorMsg(
        `Description must be ${FIELD_LIMITS.descriptionMin}–${FIELD_LIMITS.descriptionMax} characters.`
      );
      return;
    }

    setSubmitting(true);
    setUploadStatus("Creating complaint ticket...");
    try {
      const created = await createMobileComplaint({
        title: cleanTitle,
        description: cleanDesc,
        category,
        priority,
        departmentId,
        locationId,
      });

      const warnings: string[] = [];
      for (let i = 0; i < photos.length; i += 1) {
        setUploadStatus(`Uploading photo ${i + 1} of ${photos.length}...`);
        try {
          await uploadComplaintMediaFile({
            complaintId: created.id,
            attachmentType: "complaint_photo",
            uri: photos[i].uri,
            mimeType: photos[i].mimeType,
            sizeBytes: photos[i].sizeBytes,
          });
        } catch (uploadErr) {
          warnings.push(
            `Photo ${i + 1}: ${extractSafeErrorMessage(
              uploadErr,
              "Upload failed"
            )}`
          );
        }
      }

      setCreatedTicket({
        id: created.id,
        ticketCode: created.ticketCode,
        warnings,
      });
      setTitle("");
      setDescription("");
      setCategory("general");
      setPriority("medium");
      setDepartmentId(null);
      setLocationId(null);
      setPhotos([]);
      setAiNote(null);
    } catch (err) {
      setErrorMsg(extractSafeErrorMessage(err, "Unable to submit complaint."));
    } finally {
      setSubmitting(false);
      setUploadStatus(null);
    }
  }

  return (
    <ScreenContainer keyboardAware>
      <BrandHeader
        title="Report Issue"
        subtitle="Describe the problem and attach photos for your maintenance team."
      />

      {errorMsg ? <AlertBanner variant="error" message={errorMsg} /> : null}
      {aiNote ? <AlertBanner variant="info" message={aiNote} /> : null}

      {createdTicket ? (
        <Card variant="mint" style={styles.successCard}>
          <Text style={styles.successTitle}>
            Complaint Submitted · {createdTicket.ticketCode}
          </Text>
          <Text style={styles.successBody}>
            Your maintenance ticket has been logged and assigned an SLA target.
          </Text>
          {createdTicket.warnings.map((w, idx) => (
            <AlertBanner key={idx} variant="warning" message={w} />
          ))}
          <PrimaryButton
            label="Open Ticket Details"
            onPress={() => router.push(`/complaints/${createdTicket.id}`)}
          />
        </Card>
      ) : null}

      <Card style={styles.formCard}>
        <FormField
          label="Issue Title"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Water leak near Hostel Block B"
          maxLength={FIELD_LIMITS.titleMax}
          editable={!submitting}
        />

        <FormField
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Explain what is damaged, severity, and exact spot..."
          multiline
          maxLength={FIELD_LIMITS.descriptionMax}
          editable={!submitting}
        />

        {API_BASE_URL ? (
          <PrimaryButton
            label="Suggest Category & Priority (AI)"
            variant="sage"
            onPress={handleSuggestClassification}
            loading={aiLoading}
            disabled={submitting}
          />
        ) : null}

        <View style={styles.group}>
          <Text style={styles.groupLabel}>Category</Text>
          <View style={styles.chipWrap}>
            {VALID_COMPLAINT_CATEGORIES.map((item) => (
              <ChipOption
                key={item.value}
                label={item.label}
                selected={category === item.value}
                onPress={() => setCategory(item.value)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={styles.groupLabel}>Priority</Text>
          <View style={styles.chipWrap}>
            {VALID_PRIORITIES.map((item) => (
              <ChipOption
                key={item.value}
                label={item.label}
                selected={priority === item.value}
                onPress={() => setPriority(item.value)}
              />
            ))}
          </View>
        </View>

        {departments.length > 0 ? (
          <View style={styles.group}>
            <Text style={styles.groupLabel}>Department (Optional)</Text>
            <View style={styles.chipWrap}>
              <ChipOption
                label="Auto-route"
                selected={departmentId === null}
                onPress={() => setDepartmentId(null)}
              />
              {departments.map((d) => (
                <ChipOption
                  key={d.id}
                  label={d.name}
                  selected={departmentId === d.id}
                  onPress={() => setDepartmentId(d.id)}
                />
              ))}
            </View>
          </View>
        ) : null}

        {locations.length > 0 ? (
          <View style={styles.group}>
            <Text style={styles.groupLabel}>Location (Optional)</Text>
            <View style={styles.chipWrap}>
              <ChipOption
                label="No tag"
                selected={locationId === null}
                onPress={() => setLocationId(null)}
              />
              {locations.map((loc) => (
                <ChipOption
                  key={loc.id}
                  label={loc.label}
                  selected={locationId === loc.id}
                  onPress={() => setLocationId(loc.id)}
                />
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.group}>
          <Text style={styles.groupLabel}>
            Photos (Optional · max {MAX_COMPOSER_PHOTOS}, 10 MB each)
          </Text>
          <PrimaryButton
            label={
              photos.length > 0
                ? `Add More Photos (${photos.length}/${MAX_COMPOSER_PHOTOS})`
                : "Select Photos from Gallery"
            }
            variant="secondary"
            onPress={handlePickPhotos}
            disabled={submitting}
          />

          {photos.length > 0 ? (
            <View style={styles.photoGrid}>
              {photos.map((photo, index) => (
                <View key={`${photo.uri}-${index}`} style={styles.photoItem}>
                  <Image
                    source={{ uri: photo.uri }}
                    style={styles.photoThumb}
                    contentFit="cover"
                  />
                  <Text style={styles.photoMeta} numberOfLines={1}>
                    {formatBytes(photo.sizeBytes)}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setPhotos((prev) => prev.filter((_, idx) => idx !== index))
                    }
                    style={styles.removeBadge}
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {uploadStatus ? (
          <AlertBanner variant="info" message={uploadStatus} />
        ) : null}

        <PrimaryButton
          label={submitting ? "Submitting..." : "Submit Complaint"}
          onPress={handleSubmit}
          loading={submitting}
        />
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  formCard: {
    gap: Spacing.three,
  },
  successCard: {
    gap: 10,
  },
  successTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: FixFlowPalette.charcoal,
  },
  successBody: {
    fontSize: 14,
    color: FixFlowPalette.charcoalMuted,
  },
  group: {
    gap: 8,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: FixFlowPalette.charcoal,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  photoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  photoItem: {
    width: 100,
    gap: 4,
  },
  photoThumb: {
    width: 100,
    height: 80,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: FixFlowPalette.borderStrong,
  },
  photoMeta: {
    fontSize: 11,
    color: FixFlowPalette.charcoalSubtle,
  },
  removeBadge: {
    paddingVertical: 2,
  },
  removeText: {
    fontSize: 12,
    fontWeight: "600",
    color: FixFlowPalette.dangerText,
  },
});
