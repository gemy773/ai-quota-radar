import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppProvider, useApp } from './src/context/AppContext';
import { AddToolModal } from './src/screens/AddToolModal';
import { ApiKeysScreen } from './src/screens/ApiKeysScreen';
import { ConnectGmailScreen } from './src/screens/ConnectGmailScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import { RenewalsScreen } from './src/screens/RenewalsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { ToolDetailModal } from './src/screens/ToolDetailModal';
import { colors } from './src/theme/colors';
import { ScreenName } from './src/types';

const AppShell: React.FC = () => {
  const { ready, subscriptions, isRTL, t } = useApp();
  const [activeTab, setActiveTab] = useState<ScreenName>('dashboard');
  const [selectedToolId, setSelectedToolId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  if (!ready) {
    return (
      <SafeAreaView style={styles.loadingWrap}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>{t.appName}</Text>
      </SafeAreaView>
    );
  }

  const selectedTool = selectedToolId
    ? subscriptions.find((s) => s.id === selectedToolId) ?? null
    : null;

  const tabs: {
    id: ScreenName;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
    iconActive: keyof typeof Ionicons.glyphMap;
  }[] = [
    {
      id: 'dashboard',
      label: t.navDashboard,
      icon: 'speedometer-outline',
      iconActive: 'speedometer',
    },
    {
      id: 'renewals',
      label: t.navRenewals,
      icon: 'calendar-outline',
      iconActive: 'calendar',
    },
    {
      id: 'gmail',
      label: t.navGmail,
      icon: 'mail-outline',
      iconActive: 'mail',
    },
    {
      id: 'apikeys',
      label: t.navApiKeys,
      icon: 'key-outline',
      iconActive: 'key',
    },
    {
      id: 'settings',
      label: t.navSettings,
      icon: 'settings-outline',
      iconActive: 'settings',
    },
  ];

  const orderedTabs = isRTL ? [...tabs].reverse() : tabs;

  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
      <StatusBar style="light" />

      <View style={styles.content}>
        {activeTab === 'dashboard' && (
          <DashboardScreen
            onSelectTool={(sub) => setSelectedToolId(sub.id)}
            onOpenAddModal={() => setAddOpen(true)}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'renewals' && (
          <RenewalsScreen onSelectTool={(sub) => setSelectedToolId(sub.id)} />
        )}
        {activeTab === 'gmail' && <ConnectGmailScreen />}
        {activeTab === 'apikeys' && <ApiKeysScreen />}
        {activeTab === 'settings' && <SettingsScreen />}
      </View>

      {/* Bottom Tab Navigation */}
      <View style={styles.tabBar}>
        {orderedTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setActiveTab(tab.id)}
              style={styles.tabItem}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <View style={[styles.tabIconWrap, active && styles.tabIconActive]}>
                <Ionicons
                  name={active ? tab.iconActive : tab.icon}
                  size={20}
                  color={active ? colors.primary : colors.textMuted}
                />
              </View>
              <Text
                style={[styles.tabLabel, active && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ToolDetailModal
        subscription={selectedTool}
        onClose={() => setSelectedToolId(null)}
      />
      <AddToolModal visible={addOpen} onClose={() => setAddOpen(false)} />
    </SafeAreaView>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.textPrimary,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.bgElevated,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 6,
    paddingBottom: 6,
    paddingHorizontal: 6,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabIconWrap: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tabIconActive: {
    backgroundColor: colors.primarySoft,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textMuted,
  },
  tabLabelActive: {
    color: colors.primary,
    fontWeight: '700',
  },
});
