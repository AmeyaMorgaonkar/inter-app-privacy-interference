import React, { useRef, useState } from "react";
import {
  Animated,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Badge,
  Card,
  CardGroup,
  DonutChart,
  ListRow,
  QuickActionTile,
  ScoreCard,
  ScreenContainer,
  ScreenHeader,
  SectionHeader,
  SegmentedControl,
  StatCard,
  useTabBarBottomPadding,
  BrandMark,
} from "../components/ui";
import { fontSizes, fonts, spacing, useTheme } from "../theme/tokens";

export interface ComponentGalleryProps {
  isVisible?: boolean;
  onNavigateBack?: () => void;
}

export const ComponentGallery: React.FC<ComponentGalleryProps> = ({
  isVisible = true,
  onNavigateBack,
}) => {
  const { colors } = useTheme();
  const bottomPadding = useTabBarBottomPadding();

  const [selectedTile, setSelectedTile] = useState<string>("scans");
  const [selectedView, setSelectedView] = useState<string>("overview");
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const scrollY = useRef(new Animated.Value(0)).current;

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  };

  return (
    <ScreenContainer isActive={isVisible}>
      <Animated.ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.accent}
          />
        }
      >
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <ScreenHeader
            title="Design System Gallery"
            subtitle="Tokens, Glass Surfaces & Component Showcase"
            onBack={onNavigateBack}
            backAccessibilityLabel="Back to Home"
          />
        </View>

        <View style={styles.section}>
          <SegmentedControl
            options={[
              { label: "Overview", value: "overview" },
              { label: "Trackers", value: "trackers" },
              { label: "Graph View", value: "graph" },
            ]}
            selectedValue={selectedView}
            onValueChange={setSelectedView}
          />
        </View>

        <SectionHeader title="1. ScoreCard Component" count={2} />
        <View style={styles.section}>
          <ScoreCard
            score={88}
            title="Privacy Security Score"
            subtitle="Low cross-app data sharing detected"
            lastScanText="Last scanned 2m ago"
            actionLabel="Run Deep Scan"
            onActionPress={() => {}}
            style={styles.componentSpacing}
          />

          <ScoreCard
            score={42}
            title="High Risk Exposure"
            subtitle="14 shared SDK trackers across 8 apps"
            lastScanText="Last scanned 1h ago"
            actionLabel="View Risk Breakdown"
            onActionPress={() => {}}
          />
        </View>

        <View style={styles.section}>
          <CardGroup
            title="2. Grouped List (Swipe Left)"
            subtitle="CardGroup header integrated inside card"
            count={3}
            actionLabel="View all"
            onActionPress={() => {}}
          >
            <ListRow
              title="Instagram"
              subtitle="com.instagram.android • 8 Trackers"
              useMonoSubtitle
              rightElement={<Badge label="HIGH" variant="high" />}
              rightActions={[
                {
                  label: "Mute",
                  backgroundColor: colors.surfaceHover,
                  onPress: () => {},
                },
                {
                  label: "Block",
                  backgroundColor: colors.danger,
                  onPress: () => {},
                },
              ]}
            />
            <ListRow
              title="Signal Private Messenger"
              subtitle="org.thoughtcrime.securesms • 0 Trackers"
              useMonoSubtitle
              rightElement={<Badge label="SAFE" variant="safe" />}
              rightActions={[
                {
                  label: "Details",
                  backgroundColor: colors.surfaceHover,
                  onPress: () => {},
                },
              ]}
            />
            <ListRow
              title="Meta Audience Network"
              subtitle="SDK Provider • Embedded in 12 apps"
              useMonoSubtitle
              rightElement={<Badge label="MODERATE" variant="moderate" />}
              rightActions={[
                {
                  label: "Report",
                  backgroundColor: colors.warning,
                  onPress: () => {},
                },
              ]}
            />
          </CardGroup>
        </View>

        <SectionHeader title="3. Badge Component" count={5} />
        <View style={[styles.section, styles.rowWrap]}>
          <Badge label="SAFE" variant="safe" style={styles.badgeItem} />
          <Badge label="MODERATE" variant="moderate" style={styles.badgeItem} />
          <Badge label="HIGH RISK" variant="high" style={styles.badgeItem} />
          <Badge label="NEUTRAL" variant="neutral" style={styles.badgeItem} />
          <Badge label="MONO: 99.4%" variant="safe" useMono style={styles.badgeItem} />
        </View>

        <SectionHeader title="4. QuickActionTile Component" count={3} />
        <View style={[styles.section, styles.tileRow]}>
          <QuickActionTile
            title="Security Scan"
            subtitle="FULL SCAN"
            selected={selectedTile === "scans"}
            onPress={() => setSelectedTile("scans")}
            style={styles.tileItem}
          />
          <QuickActionTile
            title="Tracker Graph"
            subtitle="32 NODES"
            selected={selectedTile === "graph"}
            onPress={() => setSelectedTile("graph")}
            style={styles.tileItem}
          />
          <QuickActionTile
            title="Simulate App"
            subtitle="SEARCH"
            selected={selectedTile === "search"}
            onPress={() => setSelectedTile("search")}
            style={styles.tileItem}
          />
        </View>

        <View style={styles.section}>
          <CardGroup
            title="5. DonutChart Component"
            subtitle="Segmented arcs with round & butt caps"
            count={4}
          >
            <View style={{ padding: spacing.lg }}>
              <DonutChart
                data={[
                  { id: "1", label: "Identity & Profiling", value: 261, percentage: 56, color: colors.chart1 },
                  { id: "2", label: "Storage & Documents", value: 108, percentage: 23, color: colors.chart2 },
                  { id: "3", label: "Contacts & Social", value: 64, percentage: 14, color: colors.chart3 },
                  { id: "4", label: "Others", value: 12, percentage: 2, color: colors.chartOther },
                ]}
                totalValue={445}
                totalLabel="apps"
              />
            </View>
          </CardGroup>
        </View>

        <SectionHeader title="6. StatCard Component" count={4} />
        <View style={[styles.section, styles.statGrid]}>
          <View style={styles.statGridItem}>
            <StatCard id="s1" label="Apps scanned" value={464} icon="grid" variant="compact" onPress={() => {}} />
          </View>
          <View style={styles.statGridItem}>
            <StatCard id="s2" label="Trackers found" value={50} icon="shield" variant="compact" onPress={() => {}} />
          </View>
          <View style={styles.statGridItem}>
            <StatCard id="s3" label="Shared SDKs" value={26} icon="share-2" variant="compact" onPress={() => {}} />
          </View>
          <View style={styles.statGridItem}>
            <StatCard id="s4" label="Side-channel apps" value={459} icon="alert-triangle" variant="compact" onPress={() => {}} />
          </View>
        </View>

        <SectionHeader title="7. Glass Card Spec" count={7} />
        <Card contentStyle={styles.demoBox}>
          <Text style={[styles.demoText, { color: colors.foregroundMuted }]}>
            Static glassmorphism: translucent fill over non-scrolling RadialGradient AmbientBackground with diagonal LinearGradient sheen and lit top/left borders.
          </Text>
        </Card>

        <SectionHeader title="8. BrandMark Component" count={2} />
        <Card contentStyle={styles.demoBox}>
          <View style={styles.rowWrap}>
            <BrandMark variant="wordmark" size={72} />
            <BrandMark variant="route" size={44} />
          </View>
        </Card>
      </Animated.ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    paddingTop: spacing.xs,
  },
  header: {
    marginBottom: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  section: {
    marginBottom: spacing.xl,
  },
  componentSpacing: {
    marginBottom: spacing.md,
  },
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  badgeItem: {
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  tileRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  tileItem: {
    flex: 1,
  },
  statGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  statGridItem: {
    flexBasis: "48%",
    flexGrow: 1,
  },
  demoBox: {
    padding: spacing.md,
  },
  demoText: {
    fontFamily: fonts.sans,
    fontSize: fontSizes.sm,
    lineHeight: 20,
  },
});
