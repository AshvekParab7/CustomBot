import React, { useState, Suspense, useEffect, useMemo, useRef } from 'react';
import { View, TextInput, Button, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Canvas } from '@react-three/fiber/native';
import * as Speech from 'expo-speech';
import { useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

const originalLog = console.log;

console.log = (...args) => {
  if (
    typeof args[0] === "string" &&
    args[0].includes("EXGL: gl.pixelStorei()")
  ) {
    return; // 🚫 block it
  }
  originalLog(...args);
};

/* ================= TYPES ================= */
type AvatarKey = 'Spiderman' | 'Robot';
type AnimState = 'idle' | 'talking';

type AvatarConfig = {
  model: string;
  idle: string;
  talking: string;
  rotation: [number, number, number];
};

/* ================= AVATARS ================= */
const AVATARS: Record<AvatarKey, AvatarConfig> = {
  Spiderman: {
    model: 'https://raw.githubusercontent.com/AshvekParab7/avatar-assets/main/character.glb',
    idle: 'https://raw.githubusercontent.com/AshvekParab7/avatar-assets/main/idle.glb',
    talking: 'https://raw.githubusercontent.com/AshvekParab7/avatar-assets/main/talking.glb',
    rotation: [0, 0, 0],
  },

  // 🔥 NEW WORKING MODEL (REPLACES SHINCHAN)
  Robot: {
    model: 'https://modelviewer.dev/shared-assets/models/RobotExpressive.glb',
    idle: 'https://modelviewer.dev/shared-assets/models/RobotExpressive.glb',
    talking: 'https://modelviewer.dev/shared-assets/models/RobotExpressive.glb',
    rotation: [0, 0, 0],
  }
};

/* ================= AVATAR ================= */

import { SkeletonUtils } from 'three-stdlib';

function Avatar({ animState, avatarKey }: { animState: AnimState; avatarKey: AvatarKey }) {
  const currentAction = useRef<any>(null);
  const selected = AVATARS[avatarKey];

  const model = useGLTF(selected.model) as any;
  const idle = useGLTF(selected.idle) as any;
  const talking = useGLTF(selected.talking) as any;

  const isRobot = avatarKey === "Robot";

  /* ================= Spiderman ================= */
  const mergedAnimations = useMemo(
    () => [...idle.animations, ...talking.animations],
    [idle.animations, talking.animations]
  );

  const SpidermanAnim = useAnimations(mergedAnimations, model.scene);

  /* ================= Robot ================= */
  const RobotAnim = useAnimations(model.animations, model.scene);

  useEffect(() => {
    let next: any;

    if (isRobot) {
      const { actions } = RobotAnim;

      if (!actions) return;

      next =
        animState === "talking"
          ? actions["Dance"] || actions["Walking"]
          : actions["Idle"] || actions["Standing"];

    } else {
      const { actions, names } = SpidermanAnim;

      if (!actions || names.length === 0) return;

      const idleAction = actions[names[0]];
      const talkAction = actions[names[1] || names[0]];

      next = animState === "talking" ? talkAction : idleAction;
    }

    if (!next) return;

    if (currentAction.current) {
      currentAction.current.stop();
    }

    next.reset();
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.play();

    currentAction.current = next;

  }, [animState, isRobot, SpidermanAnim, RobotAnim]);

  useEffect(() => {
    return () => currentAction.current?.stop();
  }, []);

  return (
    <group position={[0, -1.5, 0]}>
      <primitive 
  object={model.scene} 
  scale={avatarKey === "Robot" ? [0.5, 0.5, 0.5] : [1, 1, 1]} 
/>
    </group>
  );
}

/* ================= MAIN ================= */
export default function ChatScreen() {
  const [input, setInput] = useState('');
  const [reply, setReply] = useState('I am ready. Ask me anything!');
  const [anim, setAnim] = useState<AnimState>('idle');
  const [avatarKey, setAvatarKey] = useState<AvatarKey>('Spiderman');


const getAIReply = async (message: string) => {
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer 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",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-3.5-turbo",
        messages: [
          { role: "user", content: message }
        ],
      }),
    });

    const data = await res.json();

    console.log("FULL RESPONSE:", data);

    return data.choices?.[0]?.message?.content || "No reply";

  } catch (err) {
    console.log("ERROR:", err);
    return "Error getting reply";
  }
};


  const handleSend = async () => {
  if (!input.trim()) return;

  // 🔥 STOP ANY PREVIOUS SPEECH FIRST
  Speech.stop();

  // 🔥 FORCE TALKING ANIMATION
  setAnim('talking');

  // 🔥 GET AI REPLY
  const replyText = await getAIReply(input);

  setReply(replyText);

  // 🎭 VOICE SETTINGS
  const voiceConfig =
    avatarKey === "Robot"
      ? { pitch: 0.65, rate: 1.15 }
      : { pitch: 1.3, rate: 1.1 };

  // 🔥 SAFETY TIMER (keeps animation running fully)
  const estimatedDuration = Math.max(replyText.length * 60, 1500);
  let fallbackTimer: any = setTimeout(() => {
    setAnim('idle');
  }, estimatedDuration);

  // 🔥 SPEAK
  Speech.speak(replyText, {
    ...voiceConfig,

    onDone: () => {
      clearTimeout(fallbackTimer);
      setAnim('idle');
    },

    onStopped: () => {
      clearTimeout(fallbackTimer);
      setAnim('idle');
    },

    onError: () => {
      clearTimeout(fallbackTimer);
      setAnim('idle');
    },
  });

  setInput('');
};

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.canvasContainer}>
        <Canvas camera={{ position: [0, 1.6, 4], fov: 45 }}>
          <ambientLight intensity={3} />
          <directionalLight position={[2, 5, 5]} intensity={2} />
          <pointLight position={[0, 3, 6]} intensity={1.5} />

          <Suspense fallback={null}>
            <Avatar animState={anim} avatarKey={avatarKey} />
          </Suspense>
        </Canvas>
      </View>

      <View style={styles.ui}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginBottom: 10 }}>
          <Button title="Spiderman" onPress={() => setAvatarKey('Spiderman')} />
          <View style={{ width: 10 }} />
          <Button title="Robot" onPress={() => setAvatarKey('Robot')} />
        </View>

        <View style={styles.chatBox}>
          <Text style={styles.bubble}>{reply}</Text>
        </View>

        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Ask something..."
          placeholderTextColor="#999"
        />

        <Button title="Send Message" onPress={handleSend} color="#5865F2" />
      </View>
    </KeyboardAvoidingView>
  );
}

/* ================= STYLES ================= */
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#3a3434' },
  canvasContainer: { flex: 2 },
  ui: {
    flex: 1.2,
    padding: 20,
    backgroundColor: '#fff',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  chatBox: {
    minHeight: 60,
    justifyContent: 'center',
    marginBottom: 10,
  },
  input: {
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    marginBottom: 20,
    padding: 10,
    color: '#000',
    fontSize: 16,
  },
  bubble: {
    padding: 15,
    backgroundColor: '#f0f2f5',
    borderRadius: 15,
    textAlign: 'center',
    fontSize: 16,
    color: '#333',
  },
});