export enum Module {
  VISUAL_STORYBOARD_ANIME = 'VISUAL_STORYBOARD_ANIME',
  REAL_TIME_IMAGE_GEN = 'REAL_TIME_IMAGE_GEN',
  POSTER_DESIGN = 'POSTER_DESIGN',
  IMAGE_VIDEO = 'IMAGE_VIDEO',
  AUDIO = 'AUDIO',
  MOTION_GRAPHICS = 'MOTION_GRAPHICS',
  STORYBOARD = 'STORYBOARD',
  BRANDING = 'BRANDING',
}

export interface StoryboardScene {
  scene: number;
  visual_description: string;
  camera_angle: string;
  transition: string;
  image_url?: string;
}

export interface ChatMessage {
  sender: 'user' | 'ai';
  text: string;
}