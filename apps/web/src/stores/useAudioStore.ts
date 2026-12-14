import { create } from "zustand";

type AudioStore = {
  isMuted: boolean;
  toggleMute: () => void;
  reset: () => void;
};

export const useAudioStore = create<AudioStore>()((set) => {
  return {
    isMuted: false,
    toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),
    reset: () => set({ isMuted: false })
  };
});
