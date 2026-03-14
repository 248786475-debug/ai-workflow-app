import type { ComponentProps } from "react";
import type { PageId } from "../../lib/dashboard-data";
import { ConnectorsPage } from "../connectors/ConnectorsPage";
import {
  AssetsPage,
  LogsPage,
  OverviewPage,
  OutputsPage,
  RunsPage,
  SettingsPage,
  TemplatesPage
} from "./ProjectDetailPages";
import { ProjectsPage } from "../projects/ProjectsPage";
import { WorkflowPage } from "../workflow/WorkflowPage";

type AppPageRouterProps = {
  page: PageId;
  projectsPageProps: ComponentProps<typeof ProjectsPage>;
  overviewPageProps: ComponentProps<typeof OverviewPage>;
  assetsPageProps: ComponentProps<typeof AssetsPage>;
  workflowPageProps: ComponentProps<typeof WorkflowPage>;
  outputsPageProps: ComponentProps<typeof OutputsPage>;
  logsPageProps: ComponentProps<typeof LogsPage>;
  templatesPageProps: ComponentProps<typeof TemplatesPage>;
  runsPageProps: ComponentProps<typeof RunsPage>;
  connectorsPageProps: ComponentProps<typeof ConnectorsPage>;
  settingsPageProps: ComponentProps<typeof SettingsPage>;
};

export function AppPageRouter({
  page,
  projectsPageProps,
  overviewPageProps,
  assetsPageProps,
  workflowPageProps,
  outputsPageProps,
  logsPageProps,
  templatesPageProps,
  runsPageProps,
  connectorsPageProps,
  settingsPageProps
}: AppPageRouterProps) {
  switch (page) {
    case "projects":
      return <ProjectsPage {...projectsPageProps} />;
    case "overview":
      return <OverviewPage {...overviewPageProps} />;
    case "assets":
      return <AssetsPage {...assetsPageProps} />;
    case "workflow":
      return <WorkflowPage {...workflowPageProps} />;
    case "outputs":
      return <OutputsPage {...outputsPageProps} />;
    case "logs":
      return <LogsPage {...logsPageProps} />;
    case "templates":
      return <TemplatesPage {...templatesPageProps} />;
    case "runs":
      return <RunsPage {...runsPageProps} />;
    case "connectors":
      return <ConnectorsPage {...connectorsPageProps} />;
    case "settings":
      return <SettingsPage {...settingsPageProps} />;
    default:
      return <ProjectsPage {...projectsPageProps} />;
  }
}
