import React from "react";
import { ContainerScroll } from "@/components/ui/container-scroll-animation";
import { ToolWorkbench } from "@/components/ToolWorkbench";
import { type AgentState } from "@/components/ui/particle-agent";
import { type ToolId } from "@/lib/security-tools";

interface HeroScrollShowcaseProps {
  activeTool: ToolId;
  onSelectTool: (tool: ToolId) => void;
  onAgentStateChange?: (state: AgentState) => void;
}

export const HeroScrollShowcase: React.FC<HeroScrollShowcaseProps> = ({
  activeTool,
  onSelectTool,
  onAgentStateChange,
}) => {
  return (
    <section id="tools" className="relative overflow-x-clip">
      <ContainerScroll
        titleComponent={
          <div className="mb-8 px-2 sm:mb-10 md:mb-12">
            <p className="mb-3 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              ( The cabinet · 3D Scroll Console )
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl md:text-6xl md:leading-[1.02]">
              Pick a tool, get an <span className="rub-italic">answer.</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-muted-foreground sm:text-base">
              Four checks execute completely offline in your browser. Five query the CyberNexus backend safely.
            </p>
          </div>
        }
      >
        <ToolWorkbench
          activeTool={activeTool}
          onSelectTool={onSelectTool}
          onAgentStateChange={onAgentStateChange}
        />
      </ContainerScroll>
    </section>
  );
};
