import React, { useState, Suspense, useEffect, useMemo, useRef } from 'react';
import {
  View,
  TextInput,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Animated,
  Easing,
  Dimensions,
  StatusBar,
} from 'react-native';
import { Canvas } from '@react-three/fiber/native';
import * as Speech from 'expo-speech';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';

/* ── suppress noisy log ── */
const originalLog = console.log;
console.log = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('EXGL: gl.pixelStorei()')) return;
  originalLog(...args);
};

const { width: SW, height: SH } = Dimensions.get('window');

/* ═══════════════ TYPES ═══════════════ */
type AvatarKey = 'Spiderman' | 'Robot';
type AnimState = 'idle' | 'talking';
type AvatarConfig = {
  model: string; idle: string; talking: string;
  rotation: [number, number, number];
};

/* ═══════════════ AVATARS ═══════════════ */
const AVATARS: Record<AvatarKey, AvatarConfig> = {
  Spiderman: {
    model: 'https://raw.githubusercontent.com/AshvekParab7/avatar-assets/main/character.glb',
    idle: 'https://raw.githubusercontent.com/AshvekParab7/avatar-assets/main/idle.glb',
    talking: 'https://raw.githubusercontent.com/AshvekParab7/avatar-assets/main/talking.glb',
    rotation: [0, 0, 0],
  },
  Robot: {
    model: 'https://modelviewer.dev/shared-assets/models/RobotExpressive.glb',
    idle: 'https://modelviewer.dev/shared-assets/models/RobotExpressive.glb',
    talking: 'https://modelviewer.dev/shared-assets/models/RobotExpressive.glb',
    rotation: [0, 0, 0],
  },
};

/* ═══════════════ AVATAR 3D ═══════════════ */
function Avatar({ animState, avatarKey }: { animState: AnimState; avatarKey: AvatarKey }) {
  const currentAction = useRef<any>(null);
  const selected = AVATARS[avatarKey];
  const model = useGLTF(selected.model) as any;
  const idle = useGLTF(selected.idle) as any;
  const talking = useGLTF(selected.talking) as any;
  const isRobot = avatarKey === 'Robot';
  const mergedAnimations = useMemo(
    () => [...idle.animations, ...talking.animations],
    [idle.animations, talking.animations]
  );
  const SpidermanAnim = useAnimations(mergedAnimations, model.scene);
  const RobotAnim = useAnimations(model.animations, model.scene);

  useEffect(() => {
    let next: any;
    if (isRobot) {
      const { actions } = RobotAnim;
      if (!actions) return;
      next = animState === 'talking'
        ? actions['Dance'] || actions['Walking']
        : actions['Idle'] || actions['Standing'];
    } else {
      const { actions, names } = SpidermanAnim;
      if (!actions || names.length === 0) return;
      const idleAction = actions[names[0]];
      const talkAction = actions[names[1] || names[0]];
      next = animState === 'talking' ? talkAction : idleAction;
    }
    if (!next) return;
    if (currentAction.current) currentAction.current.stop();
    next.reset();
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.play();
    currentAction.current = next;
  }, [animState, isRobot, SpidermanAnim, RobotAnim]);

  useEffect(() => { return () => currentAction.current?.stop(); }, []);

  return (
    <group position={[0, -1, 0]}>
      <primitive
        object={model.scene}
        scale={avatarKey === 'Robot' ? [0.5, 0.5, 0.5] : [1, 1, 1]}
      />
    </group>
  );
}

/* ═══════════════ PULSE RING ═══════════════ */
function PulseRing({ active }: { active: boolean }) {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    if (active) {
      const loop = Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(scale, { toValue: 1.5, duration: 900, useNativeDriver: true, easing: Easing.out(Easing.circle) }),
            Animated.timing(scale, { toValue: 1, duration: 900, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(opacity, { toValue: 0, duration: 900, useNativeDriver: true }),
            Animated.timing(opacity, { toValue: 0.6, duration: 900, useNativeDriver: true }),
          ]),
        ])
      );
      loop.start();
      return () => loop.stop();
    } else {
      scale.setValue(1);
      opacity.setValue(0.6);
    }
  }, [active]);

  return (
    <Animated.View
      style={[
        styles.pulseRing,
        { transform: [{ scale }], opacity, borderColor: active ? '#00f5ff' : '#7c3aed' },
      ]}
    />
  );
}

/* ═══════════════ WAVEFORM BARS ═══════════════ */
function WaveformBars({ active }: { active: boolean }) {
  const bars = Array.from({ length: 7 }, (_, i) => useRef(new Animated.Value(0.2)).current);

  useEffect(() => {
    if (active) {
      const animations = bars.map((bar, i) =>
        Animated.loop(
          Animated.sequence([
            Animated.timing(bar, {
              toValue: Math.random() * 0.7 + 0.3,
              duration: 200 + i * 80,
              useNativeDriver: true,
            }),
            Animated.timing(bar, {
              toValue: 0.2,
              duration: 200 + i * 80,
              useNativeDriver: true,
            }),
          ])
        )
      );
      animations.forEach(a => a.start());
      return () => animations.forEach(a => a.stop());
    } else {
      bars.forEach(b => b.setValue(0.2));
    }
  }, [active]);

  return (
    <View style={styles.waveformContainer}>
      {bars.map((bar, i) => (
        <Animated.View
          key={i}
          style={[
            styles.waveBar,
            {
              transform: [{ scaleY: bar }],
              backgroundColor: active ? '#00f5ff' : '#7c3aed88',
            },
          ]}
        />
      ))}
    </View>
  );
}

/* ═══════════════ AVATAR SELECTOR BUTTON ═══════════════ */
function AvatarChip({
  label, emoji, selected, onPress,
}: { label: string; emoji: string; selected: boolean; onPress: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;

  const press = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.9, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
    ]).start();
    onPress();
  };

  return (
    <TouchableOpacity onPress={press} activeOpacity={0.85}>
      <Animated.View style={[styles.chip, selected && styles.chipActive, { transform: [{ scale }] }]}>
        <Text style={styles.chipEmoji}>{emoji}</Text>
        <Text style={[styles.chipLabel, selected && styles.chipLabelActive]}>{label}</Text>
        {selected && <View style={styles.chipDot} />}
      </Animated.View>
    </TouchableOpacity>
  );
}

/* ═══════════════ MAIN SCREEN ═══════════════ */
export default function ChatScreen() {
  const [input, setInput] = useState('');
  const [reply, setReply] = useState('Neural link established. I await your command.');
  const [anim, setAnim] = useState<AnimState>('idle');
  const [avatarKey, setAvatarKey] = useState<AvatarKey>('Spiderman');
  const [isSending, setIsSending] = useState(false);
  const inputRef = useRef<TextInput>(null);
  const replyOpacity = useRef(new Animated.Value(1)).current;
  const sendScale = useRef(new Animated.Value(1)).current;

  const getAIReply = async (message: string) => {
    try {
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.EXPO_PUBLIC_OPENROUTER_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-3.5-turbo',
          messages: [{ role: 'user', content: message }],
        }),
      });
      const data = await res.json();
      return data.choices?.[0]?.message?.content || 'No reply';
    } catch (err) {
      return 'Connection anomaly detected. Retry?';
    }
  };

  const animateReply = (newText: string) => {
    Animated.timing(replyOpacity, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => {
      setReply(newText);
      Animated.timing(replyOpacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    });
  };

  const handleSend = async () => {
    if (!input.trim() || isSending) return;
    setIsSending(true);

    Animated.sequence([
      Animated.timing(sendScale, { toValue: 0.9, duration: 80, useNativeDriver: true }),
      Animated.spring(sendScale, { toValue: 1, useNativeDriver: true }),
    ]).start();

    Speech.stop();
    setAnim('talking');
    animateReply('Processing your signal…');

    const replyText = await getAIReply(input);
    animateReply(replyText);

    const voiceConfig = avatarKey === 'Robot'
      ? { pitch: 0.65, rate: 1.15 }
      : { pitch: 1.3, rate: 1.1 };

    const estimatedDuration = Math.max(replyText.length * 60, 1500);
    let fallback: any = setTimeout(() => { setAnim('idle'); setIsSending(false); }, estimatedDuration);

    Speech.speak(replyText, {
      ...voiceConfig,
      onDone: () => { clearTimeout(fallback); setAnim('idle'); setIsSending(false); },
      onStopped: () => { clearTimeout(fallback); setAnim('idle'); setIsSending(false); },
      onError: () => { clearTimeout(fallback); setAnim('idle'); setIsSending(false); },
    });

    setInput('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.root}
    >
      <StatusBar barStyle="light-content" />

      {/* ── BACKGROUND ── */}
      <LinearGradient
        colors={['#04050f', '#0a0618', '#060b1a']}
        style={StyleSheet.absoluteFillObject}
      />

      {/* Grid lines background */}
      <View style={styles.gridOverlay} pointerEvents="none">
        {Array.from({ length: 12 }).map((_, i) => (
          <View key={i} style={[styles.gridLine, { top: (SH / 12) * i }]} />
        ))}
        {Array.from({ length: 8 }).map((_, i) => (
          <View key={i} style={[styles.gridLineV, { left: (SW / 8) * i }]} />
        ))}
      </View>

      {/* ── CANVAS ── */}
      <View style={styles.canvasWrapper}>
  
  {/* 🔥 CIRCLE CONTAINER */}
  <View style={styles.avatarCircle}>
    
    {/* Glow */}
    <View style={styles.glowRingOuter} />
    <View style={styles.glowRingInner} />
    <PulseRing active={anim === 'talking'} />

    {/* 🎯 CANVAS INSIDE CIRCLE */}
    <View style={{ zIndex: 2 }}>
    <Canvas
  style={{ width: 240, height: 240 }}
  camera={{ position: [0, 1.6, 4], fov: 45 }}
>
      <ambientLight intensity={3} />
      <directionalLight position={[2, 5, 5]} intensity={2} />
      <pointLight position={[0, 3, 6]} intensity={1.5} />

      <Suspense fallback={null}>
        <Avatar animState={anim} avatarKey={avatarKey} />
      </Suspense>
    </Canvas></View>

  </View>

  {/* Badge */}
  <View style={styles.nameBadge}>
    <View style={[styles.statusDot, { backgroundColor: anim === 'talking' ? '#00f5ff' : '#7c3aed' }]} />
    <Text style={styles.nameBadgeText}>{avatarKey.toUpperCase()}</Text>
    <Text style={styles.statusText}>{anim === 'talking' ? 'SPEAKING' : 'STANDBY'}</Text>
  </View>
</View>

      {/* ── BOTTOM PANEL ── */}
      <BlurView intensity={30} tint="dark" style={styles.panel}>
        <LinearGradient
          colors={['rgba(10,6,28,0.92)', 'rgba(4,5,15,0.98)']}
          style={StyleSheet.absoluteFillObject}
        />

        {/* Top accent line */}
        <LinearGradient
          colors={['transparent', '#00f5ff', '#7c3aed', 'transparent']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={styles.panelTopLine}
        />

        {/* Avatar selector */}
        <View style={styles.selectorRow}>
          <Text style={styles.selectorLabel}>SELECT AVATAR</Text>
          <View style={styles.chips}>
            <AvatarChip label="Spiderman" emoji="🕷️" selected={avatarKey === 'Spiderman'} onPress={() => setAvatarKey('Spiderman')} />
            <AvatarChip label="Robot" emoji="🤖" selected={avatarKey === 'Robot'} onPress={() => setAvatarKey('Robot')} />
          </View>
        </View>

        {/* Reply box */}
        <View style={styles.replyBox}>
          <LinearGradient
            colors={['rgba(0,245,255,0.04)', 'rgba(124,58,237,0.04)']}
            style={StyleSheet.absoluteFillObject}
          />
          <View style={styles.replyHeader}>
            <WaveformBars active={anim === 'talking'} />
            <Text style={styles.replyHeaderLabel}>NEURAL OUTPUT</Text>
          </View>
          <Animated.Text style={[styles.replyText, { opacity: replyOpacity }]} numberOfLines={4}>
            {reply}
          </Animated.Text>
        </View>

        {/* Input row */}
        <View style={styles.inputRow}>
          <View style={styles.inputWrap}>
            <LinearGradient
              colors={['rgba(0,245,255,0.08)', 'rgba(124,58,237,0.08)']}
              style={StyleSheet.absoluteFillObject}
            />
            <Text style={styles.inputPrefix}>{'> '}</Text>
            <TextInput
              ref={inputRef}
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Transmit your query…"
              placeholderTextColor="#3a4060"
              onSubmitEditing={handleSend}
              returnKeyType="send"
              selectionColor="#00f5ff"
            />
          </View>

          <TouchableOpacity onPress={handleSend} disabled={isSending} activeOpacity={0.8}>
            <Animated.View style={[styles.sendBtn, isSending && styles.sendBtnActive, { transform: [{ scale: sendScale }] }]}>
              <LinearGradient
                colors={isSending ? ['#7c3aed', '#a855f7'] : ['#00b4d8', '#00f5ff']}
                style={StyleSheet.absoluteFillObject}
              />
              <Text style={styles.sendIcon}>{isSending ? '⏳' : '⚡'}</Text>
            </Animated.View>
          </TouchableOpacity>
        </View>

        {/* Bottom label */}
        <Text style={styles.footer}>POWERED BY OPENROUTER · GPT-3.5</Text>
      </BlurView>
    </KeyboardAvoidingView>
  );
}

/* ═══════════════ STYLES ═══════════════ */
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#04050f' },

  /* Grid */
  gridOverlay: { ...StyleSheet.absoluteFillObject },
  gridLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: 'rgba(0,245,255,0.04)' },
  gridLineV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: 'rgba(124,58,237,0.04)' },

  /* Canvas */
  canvasWrapper: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glowRingOuter: {
    position: 'absolute',zIndex: 0, width: 240, height: 240, borderRadius: 120,
    backgroundColor: 'rgba(0,245,255,0.03)',
    shadowColor: '#00f5ff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 60,
    elevation: 20,
  },
  glowRingInner: {
    position: 'absolute',zIndex: 0, width: 160, height: 160, borderRadius: 80,
    backgroundColor: 'rgba(124,58,237,0.05)',
    shadowColor: '#7c3aed', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 40,
  },
  pulseRing: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    borderWidth: 1.5, borderColor: '#00f5ff',
  },
  nameBadge: {
    position: 'absolute', bottom: 16, flexDirection: 'row',
    alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(4,5,15,0.7)',
    borderWidth: 1, borderColor: 'rgba(0,245,255,0.18)',
    paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20,
  },
  avatarCircle: {
  width: 240,
  height: 240,
  borderRadius: 120,
  overflow: 'hidden',   // 🔥 THIS MAKES IT A CIRCLE
  alignItems: 'center',
  justifyContent: 'center',
  position: 'relative',
},
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  nameBadgeText: { color: '#e0e8ff', fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace', fontSize: 12, letterSpacing: 3, fontWeight: '700' },
  statusText: { color: '#00f5ff', fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace', fontSize: 9, letterSpacing: 2, opacity: 0.7 },

  /* Panel */
  panel: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    overflow: 'hidden', padding: 20, gap: 14,
  },
  panelTopLine: { position: 'absolute', top: 0, left: 0, right: 0, height: 1 },

  /* Selector */
  selectorRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  selectorLabel: {
    color: 'rgba(0,245,255,0.45)',
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 9, letterSpacing: 3,
  },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14,
    borderWidth: 1, borderColor: 'rgba(124,58,237,0.35)',
    backgroundColor: 'rgba(124,58,237,0.08)',
  },
  chipActive: {
    borderColor: '#00f5ff',
    backgroundColor: 'rgba(0,245,255,0.12)',
  },
  chipEmoji: { fontSize: 14 },
  chipLabel: {
    color: '#6b7db3', fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 11, letterSpacing: 1, fontWeight: '600',
  },
  chipLabelActive: { color: '#e0f8ff' },
  chipDot: {
    width: 5, height: 5, borderRadius: 3,
    backgroundColor: '#00f5ff',
    shadowColor: '#00f5ff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 1, shadowRadius: 4,
  },

  /* Reply */
  replyBox: {
    borderRadius: 16, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(0,245,255,0.12)',
    padding: 16, gap: 10,
    minHeight: 90,
  },
  replyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  replyHeaderLabel: {
    color: 'rgba(0,245,255,0.4)',
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 9, letterSpacing: 3,
  },
  replyText: {
    color: '#c8d8ff',
    fontFamily: Platform.OS === 'ios' ? 'Georgia' : 'serif',
    fontSize: 15, lineHeight: 22,
  },

  /* Waveform */
  waveformContainer: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 20 },
  waveBar: {
    width: 3, height: 18, borderRadius: 2,
    backgroundColor: '#7c3aed88',
  },

  /* Input */
  inputRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  inputWrap: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    borderRadius: 14, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(0,245,255,0.18)',
    paddingHorizontal: 14, paddingVertical: 12,
  },
  inputPrefix: {
    color: '#00f5ff', opacity: 0.6,
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 15, marginRight: 4,
  },
  input: {
    flex: 1, color: '#e0e8ff',
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 14,
  },
  sendBtn: {
    width: 52, height: 52, borderRadius: 16,
    overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#00f5ff', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 12,
    elevation: 8,
  },
  sendBtnActive: {
    shadowColor: '#7c3aed', shadowOpacity: 0.8,
  },
  sendIcon: { fontSize: 20 },

  /* Footer */
  footer: {
    textAlign: 'center', color: 'rgba(106,122,180,0.4)',
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
    fontSize: 8, letterSpacing: 2,
  },
});