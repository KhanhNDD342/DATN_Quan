import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { gymStorage } from '@/libs/storage';
import { authService } from '@/services/memberApi';
import { setAuthToken } from '@/services/apiClient';

// High-Performance Kinetic Dark
const COLORS = {
  background: '#0E100F',
  card: '#1A1D1B',
  primary: '#C8F135',
  textMain: '#F4F5F0',
  textSecondary: '#8E9490',
  border: '#282C29',
  buttonText: '#0E100F',
  error: '#FF5A36'
};

export default function LoginScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleLogin = async () => {
    if (!phone || !password) return Alert.alert('Thông báo', 'Vui lòng nhập đầy đủ thông tin.');

    setIsLoggingIn(true);
    try {
      const res = await authService.login(phone, password);

      if (res && res.token) {
        await gymStorage.setItem('gym_token', res.token);
        await gymStorage.setItem('user_role', res.user.role);
        setAuthToken(res.token);

        if (res.user.role === 'PT') {
          router.replace('/(trainer)' as any);
        } else if (res.user.role === 'MEMBER') {
          router.replace('/(member)' as any);
        } else {
          Alert.alert('Lỗi', 'Vai trò không được hỗ trợ trên ứng dụng di động.');
        }
      }
    } catch (e: any) {
      Alert.alert('Lỗi', 'Số điện thoại hoặc mật khẩu không chính xác.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.logoText}>TITAN<Text style={styles.logoAccent}>GYM</Text></Text>
          <Text style={styles.subtitle}>Hội viên &amp; Huấn luyện viên</Text>
        </View>

        <View style={styles.form}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Số điện thoại</Text>
            <TextInput
              style={styles.input}
              placeholder="Nhập số điện thoại"
              placeholderTextColor="#555B57"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Mật khẩu</Text>
            <TextInput
              style={styles.input}
              placeholder="********"
              placeholderTextColor="#555B57"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          <TouchableOpacity
            disabled={isLoggingIn}
            onPress={handleLogin}
            style={[styles.loginButton, isLoggingIn && styles.buttonDisabled]}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>
              {isLoggingIn ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  header: {
    marginBottom: 44,
    alignItems: 'center',
  },
  logoText: {
    fontSize: 42,
    fontWeight: '900',
    color: COLORS.textMain,
    letterSpacing: -1,
  },
  logoAccent: {
    color: COLORS.primary,
  },
  subtitle: {
    color: COLORS.textSecondary,
    marginTop: 6,
    fontWeight: '700',
    letterSpacing: 2,
    fontSize: 11,
    textTransform: 'uppercase',
  },
  form: {
    width: '100%',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    color: COLORS.textSecondary,
    marginBottom: 8,
    marginLeft: 4,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: COLORS.card,
    color: COLORS.textMain,
    padding: 16,
    borderRadius: 16,
    fontSize: 15,
    fontWeight: '600',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  loginButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    marginTop: 28,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: COLORS.buttonText,
    fontWeight: '900',
    fontSize: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});
