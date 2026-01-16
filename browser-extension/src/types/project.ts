export interface Project {
  id: string;
  user_id: string;
  name: string;
  logfire_organization: string | null;
  logfire_data_region: 'us' | 'eu';
  is_default: boolean;
  token_preview: string | null;
  environments: ProjectEnvironment[];
  created_at: string;
  updated_at: string;
}

export interface ProjectEnvironment {
  id: string;
  project_id: string;
  environment_name: string;
  is_default: boolean;
  last_seen_at: string;
}

export interface ProjectCreate {
  logfire_read_token: string;
  logfire_data_region: 'us' | 'eu';
  is_default?: boolean;
}

export interface ProjectUpdate {
  logfire_read_token?: string;
  logfire_data_region?: 'us' | 'eu';
  is_default?: boolean;
}

export interface ProjectList {
  items: Project[];
  total: number;
}
