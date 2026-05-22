export interface ReadmeContext {
  path: string;
  title: string;
  summary: string;
  content: string;
}

export interface ReadmeReaderOptions {
  cwd: string;
  readmePath?: string;
}

export interface MotionBrief {
  readme: {
    title: string;
    summary: string;
    audience: string;
  };
  designPrompt: string;
  animation: {
    width: number;
    height: number;
    durationSeconds: number;
    loop: "seamless";
    style: string;
    beats: string[];
  };
  constraints: {
    readableAtSmallSize: boolean;
    avoidTinyText: boolean;
    avoidFlashing: boolean;
    githubReadmeSafe: boolean;
  };
  outputs: {
    source: string;
    gif: string;
    poster: string;
  };
}
