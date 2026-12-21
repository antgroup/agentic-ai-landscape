export type OpenDiggerProject = {
  id: string;
  name: string;
  name_zh: string;
  description: string;
  avatar: string;
  rank: number | null;
  rankDelta: number | null;
  openrank: number | null;
  openrankDelta: number | null;
  participants: number | null;
  participantsDelta: number | null;
  foundations?: string[];
  aliases?: string[];
  repositoryName?: string;
  profile?: OpenDiggerProjectDetail["metadata"];
};

export type LandscapeGroup = {
  id: string;
  name: string;
  categories: { id: string; name: string; projectIds: string[] }[];
};

export type OpenDiggerLandscape = {
  month: string;
  updatedAt: number | null;
  projects: OpenDiggerProject[];
  groups: LandscapeGroup[] | null;
};

export type ProjectTrend = { month: string; value: number }[];

export type LandscapeRepositoryHealth = {
  stars: number | null;
  starsMonth: string;
  name: string;
  language: string | null;
  firstCommitAt: string | null;
  latestCommitAt: string | null;
};

export type OpenDiggerProjectDetail = {
  metadata: {
    name?: string;
    description?: string;
    labels?: { id: string; name: string; type: string }[];
    repos?: { platform: string; name: string }[];
  } | null;
  openrank: ProjectTrend;
  repository: LandscapeRepositoryHealth | null;
  participants: number | null;
};
