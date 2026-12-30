import { createMDX } from 'fumadocs-mdx/next';

const withMDX = createMDX();

/** @type {import('next').NextConfig} */
const config = {
  agentRules: false,
  reactStrictMode: true,
  async redirects() {
    return ['find-animation-opportunities', 'review-animations'].flatMap((slug) =>
      ['', '.md'].map((suffix) => ({
        source: `/docs/automation/skills/${slug}${suffix}`,
        destination: `/docs/automation/skills/improve-animations${suffix}`,
        permanent: true,
      })),
    );
  },
};

export default withMDX(config);
