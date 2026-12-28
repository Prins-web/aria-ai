import { z } from 'zod';
import { getStore } from '../db/index.js';

export const settingsSchema = z.object({
  speaking_speed: z.number().min(0.7).max(1.3),
  tone: z.enum(['Friendly', 'Formal', 'Empathetic']),
  voice: z.enum(['Hannah', 'Austin', 'Diana']),
  language: z.enum(['Auto', 'English', 'Hindi', 'Hinglish']),
  reply_length: z.enum(['Short', 'Detailed']),
  custom_instructions: z.string().max(1500).default(''),
});

export const getSettings = () => getStore().getSettings();
export const saveSettings = (patch) => getStore().saveSettings(patch);
export const resetSettings = () => getStore().saveSettings({
  speaking_speed: 1.0,
  tone: 'Friendly',
  voice: 'Hannah',
  language: 'Auto',
  reply_length: 'Short',
  custom_instructions: '',
});
