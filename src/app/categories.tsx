import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppIcon } from '@/components/ui/AppIcon';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { FormInput } from '@/components/ui/FormInput';
import { ModalSheet } from '@/components/ui/ModalSheet';
import { PillButton } from '@/components/ui/PillButton';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { DEFAULT_CATEGORIES } from '@/data/seed';
import { useMoney } from '@/store/MoneyContext';
import { Colors, Radius, Spacing, TouchTarget, Typography } from '@/theme/tokens';
import { AppIconName, CategoryKind } from '@/types/finance';

const ICON_CHOICES: AppIconName[] = [
  'food',
  'coffee',
  'groceries',
  'shopping',
  'apparel',
  'car',
  'fuel',
  'homeBill',
  'utility',
  'wifi',
  'health',
  'fitness',
  'travel',
  'entertainment',
  'gift',
  'education',
  'sparkle',
  'other',
];

const PASTEL_PALETTES: Record<CategoryKind, { color: string; tint: string }> = {
  expense: { color: Colors.terracotta, tint: Colors.terracottaLight },
  income: { color: Colors.emerald, tint: Colors.emeraldLight },
  investment: { color: Colors.goldDark, tint: Colors.goldLight },
};

export default function CategoriesScreen() {
  const { state, addCategory, restoreDefaultCategories, getSubCategories } = useMoney();
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<AppIconName>('shopping');
  const [parentId, setParentId] = useState<string | null>(null);

  const hasMissingDefaults = useMemo(() => {
    const existingIds = new Set(state.categories.map((c) => c.id));
    return DEFAULT_CATEGORIES.some((c) => !existingIds.has(c.id));
  }, [state.categories]);

  const parents = useMemo(
    () => state.categories.filter((c) => c.type === kind && !c.parentId),
    [state.categories, kind]
  );

  const openCreateModal = (presetParentId: string | null = null) => {
    setParentId(presetParentId);
    setName('');
    setIcon(kind === 'income' ? 'sparkle' : kind === 'investment' ? 'trendingUp' : 'shopping');
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!name.trim()) return;
    const parent = parentId ? state.categories.find((c) => c.id === parentId) : undefined;
    const palette = parent ? { color: parent.color, tint: parent.tint } : PASTEL_PALETTES[kind];

    addCategory({
      name: name.trim(),
      type: kind,
      parentId: parentId ?? undefined,
      icon,
      color: palette.color,
      tint: palette.tint,
    });
    setModalOpen(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ScreenHeader
        title="Categories"
        eyebrow="Parent → Sub-Category"
        showBack
        showPrivacyToggle={false}
        rightElement={
          <Pressable
            onPress={() => openCreateModal(null)}
            accessibilityRole="button"
            accessibilityLabel="Add category"
            style={styles.addBtn}>
            <AppIcon name="plus" size={22} color={Colors.white} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.segmentTrack}>
          {(['expense', 'income', 'investment'] as CategoryKind[]).map((k) => {
            const active = kind === k;
            const label = k === 'expense' ? 'Expenses' : k === 'income' ? 'Income' : 'Invest';
            return (
              <Pressable
                key={k}
                onPress={() => setKind(k)}
                style={[styles.segmentBtn, active && styles.segmentActive]}>
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.noteBanner}>
          <AppIcon name="info" size={14} color={Colors.goldDark} />
          <Text style={styles.noteText}>
            Need vs Want is kept as a separate toggle on every transaction, never a category.
          </Text>
        </View>

        {hasMissingDefaults ? (
          <PillButton
            label="Restore Default Categories"
            variant="ghost"
            icon="undo"
            fullWidth
            onPress={restoreDefaultCategories}
          />
        ) : null}

        {parents.length === 0 ? (
          <Card rounded="lg">
            <EmptyState
              icon="category"
              title={`No ${kind} categories yet`}
              description="Create your own categories and optional sub-categories to organize transactions."
              actionLabel="Add Category"
              onAction={() => openCreateModal(null)}
            />
          </Card>
        ) : (
          parents.map((parent) => {
          const subs = getSubCategories(parent.id);
          return (
            <Card key={parent.id} rounded="lg" style={styles.parentCard}>
              <View style={styles.parentRow}>
                <View style={[styles.iconWrap, { backgroundColor: parent.tint }]}>
                  <AppIcon name={parent.icon} size={20} color={parent.color} />
                </View>
                <View style={styles.parentBody}>
                  <Text style={styles.parentName}>{parent.name}</Text>
                  <Text style={styles.parentMeta}>
                    {subs.length > 0 ? `${subs.length} sub-categories` : 'Top-level category'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => openCreateModal(parent.id)}
                  style={styles.addSubBtn}
                  hitSlop={6}>
                  <AppIcon name="plus" size={14} color={Colors.emerald} />
                  <Text style={styles.addSubText}>Sub</Text>
                </Pressable>
              </View>

              {subs.length > 0 ? (
                <View style={styles.subWrap}>
                  {subs.map((sub) => (
                    <View
                      key={sub.id}
                      style={[styles.subPill, { backgroundColor: sub.tint }]}>
                      <AppIcon name={sub.icon} size={13} color={sub.color} />
                      <Text style={styles.subPillText}>{sub.name}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>
          );
        })
        )}
      </ScrollView>

      <ModalSheet
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          parentId
            ? 'New Sub-Category'
            : `New ${kind.charAt(0).toUpperCase() + kind.slice(1)} Category`
        }>
            {parents.length > 0 ? (
              <>
                <Text style={styles.fieldLabel}>Parent category (optional)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.parentPicker}>
                  <Pressable
                    onPress={() => setParentId(null)}
                    style={[styles.pickChip, parentId === null && styles.pickChipActive]}>
                    <Text style={[styles.pickChipText, parentId === null && { color: Colors.white }]}>
                      None (Top-level)
                    </Text>
                  </Pressable>
                  {parents.map((p) => (
                    <Pressable
                      key={p.id}
                      onPress={() => setParentId(p.id)}
                      style={[styles.pickChip, parentId === p.id && styles.pickChipActive]}>
                      <Text style={[styles.pickChipText, parentId === p.id && { color: Colors.white }]}>
                        {p.name}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            ) : null}

            <FormInput
              label="Name"
              value={name}
              onChangeText={setName}
              placeholder={parentId ? 'Sub-category name' : 'Category name'}
              returnKeyType="done"
            />

            <View style={styles.iconGrid}>
              {ICON_CHOICES.map((ic) => {
                const active = icon === ic;
                return (
                  <Pressable
                    key={ic}
                    onPress={() => setIcon(ic)}
                    style={[styles.iconPick, active && styles.iconPickActive]}>
                    <AppIcon name={ic} size={20} color={active ? Colors.emerald : Colors.slate} />
                  </Pressable>
                );
              })}
            </View>

            <PillButton label="Create Category" onPress={handleSave} fullWidth />
      </ModalSheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  addBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emerald,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segmentText: {
    ...Typography.caption,
    fontWeight: '600',
    color: Colors.slate,
  },
  segmentTextActive: {
    color: Colors.charcoal,
    fontWeight: '700',
  },
  noteBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.goldLight,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: '#EADDC2',
  },
  noteText: {
    ...Typography.caption,
    color: Colors.goldDark,
    flex: 1,
  },
  parentCard: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  parentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  parentBody: {
    flex: 1,
    gap: 2,
  },
  parentName: {
    ...Typography.subheading,
    color: Colors.charcoal,
  },
  parentMeta: {
    ...Typography.micro,
    color: Colors.slate,
  },
  addSubBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    backgroundColor: Colors.emeraldLight,
  },
  addSubText: {
    ...Typography.micro,
    color: Colors.emerald,
  },
  subWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  subPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  subPillText: {
    ...Typography.micro,
    color: Colors.charcoal,
  },
  overlay: {
    flex: 1,
    backgroundColor: Colors.overlay,
    justifyContent: 'flex-end',
    padding: Spacing.md,
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sheetTitle: {
    ...Typography.heading,
    color: Colors.charcoal,
  },
  fieldLabel: {
    ...Typography.micro,
    color: Colors.slate,
    textTransform: 'uppercase',
  },
  parentPicker: {
    gap: Spacing.xs,
  },
  pickChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: Radius.pill,
    backgroundColor: Colors.surfaceMuted,
    justifyContent: 'center',
  },
  pickChipActive: {
    backgroundColor: Colors.emerald,
  },
  pickChipText: {
    ...Typography.micro,
    color: Colors.charcoal,
  },
  input: {
    minHeight: TouchTarget.min,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.borderStrong,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.md,
    fontSize: 15,
    color: Colors.charcoal,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
    justifyContent: 'space-between',
  },
  iconPick: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPickActive: {
    backgroundColor: Colors.emeraldLight,
    borderWidth: 1.5,
    borderColor: Colors.emerald,
  },
});
