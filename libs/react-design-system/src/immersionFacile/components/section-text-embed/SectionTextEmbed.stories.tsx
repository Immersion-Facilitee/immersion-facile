import type { ArgTypes, Meta, StoryObj } from "@storybook/react-vite";
import {
  SectionTextEmbed,
  type SectionTextEmbedProps,
} from "./SectionTextEmbed";

const Component = SectionTextEmbed;
type Story = StoryObj<typeof Component>;
const argTypes: Partial<ArgTypes<SectionTextEmbedProps>> | undefined = {};

const componentDescription = `
\`\`\`tsx  
import { SectionTextEmbed } from "react-design-system";
\`\`\`
`;

export default {
  title: "SectionTextEmbed",
  component: Component,
  argTypes,
  parameters: {
    docs: {
      description: {
        component: componentDescription,
      },
    },
  },
} as Meta<typeof Component>;

export const Default: Story = {
  args: {
    videoUrl: "https://www.youtube-nocookie.com/embed/T8JbppdRepI",
    videoPosterUrl: "https://www.fake-url.com/video_poster.webp",
    videoTranscription: "https://www.fake-url.com/video_transcript.txt",
  },
};
