# Agentic AI Landscape

An open-source map of the projects behind AI agents and the model infrastructure they rely on. Alongside the interactive landscape, this repository contains ecosystem research and studies of how agents participate in open-source development.


[![Explore the landscape](https://img.shields.io/badge/Online-Landscape-C7549C?style=flat)](https://insights.inclusion-ai.org/)
[![Read the collaboration report](https://img.shields.io/badge/Read-Report-7054D9?style=flat)](https://insights.inclusion-ai.org/presentations/260910_inclusion)
[![Blog](https://img.shields.io/badge/AGI-inclusionAI-White?style=flat)](https://www.inclusion-ai.org)


## Explore the landscape

The [online landscape](https://insights.inclusion-ai.org/) brings two parts of the ecosystem into one map:

- **Agent Infra** covers agent applications, coding tools and harnesses, frameworks, and runtime infrastructure such as memory, protocols and sandboxes.
- **Model Infra** covers the infrastructure used to build and run models, including data, training and inference.

Browse by category, search for a project, or open its detail card to see its profile, monthly OpenRank trend, participant count and representative repository. Foundation-hosted projects are highlighted within their categories.

The frontend uses [CNCF landscape2](https://github.com/cncf/landscape2), while project selection and trend data are based on [OpenDigger](https://github.com/X-lab2017/open-digger).

## Reports & Research

The research asks how the ecosystem is changing and what those changes mean for the people maintaining it.

| Read | Material |
| --- | --- |
| State of Open-Source Collaboration in the Agentic Era | [Online report](https://insights.inclusion-ai.org/presentations/260910_inclusion) |
| Agentic AI 2026: When the Hackathon Fever Cools Down | [Report, June 2026](https://www.inclusion-ai.org/blog/agentic-ai-202606/) |
| Open Source LLM Development Landscape 2.0: 2025 Revisited | [Report, October 2025](https://www.inclusion-ai.org/blog/llm-landscape-2-0/) |
| Open Source LLM Development 2025: Landscape, Trends and Insights | [Report, June 2025](https://www.inclusion-ai.org/blog/llm-landscape-2025/) |


<details>
<summary>Landscape snapshots — May 2026</summary>

These images preserve the May 2026 edition. Use the online landscape for the current project selection.

![Agent Infra — May 2026](./insights/260527-agentic_landscape/landscape_agent_infra.png)

![Model Infra — May 2026](./insights/260527-agentic_landscape/landscape_model_infra.png)

</details>


## Contribute

To suggest a project or report an incorrect category, [open an issue](https://github.com/antgroup/agentic-ai-landscape/issues) with:

- the canonical repository URL;
- the proposed category and a short explanation of its role.

The landscape maintainers will review each submitted project's technical role, usefulness within the proposed category, maintenance activity and available community signals before deciding whether to include it in the map.

Project labels and GitHub scopes are maintained in [OpenDigger](https://github.com/X-lab2017/open-digger/tree/master/labeled_data). Taxonomy changes should be proposed there as well as checked on this map. Preserve stable GitHub IDs when repositories move, and distinguish a whole-organization label from a single-repository label.



## License

Project code, including the web app and analysis scripts, is licensed under the
[Apache License 2.0](LICENSE).

The project's own [datasets](data/LICENSE.md) and [research materials](insights/LICENSE.md),
including the published [report downloads](apps/landscape-web/public/reports),
are licensed under [Creative Commons Attribution 4.0 International](LICENSE-CC-BY-4.0).
You may share and adapt them, including for commercial use. Credit [Agentic AI Landscape](https://github.com/antgroup/agentic-ai-landscape)
and any credited creators, link to [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
and indicate any changes.

Third-party code, datasets, excerpts, fonts, and logos remain subject to their
original terms. Follow any license or attribution notice supplied with the material.

## Initiated by communities

<p align="center">
  <img src="./apps/landscape-web/public/community-logos/ant-open-source.png" width="150" alt="Ant Open Source logo">&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="./apps/landscape-web/public/community-logos/inclusionai.png" width="180" alt="inclusionAI logo">&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="./apps/landscape-web/public/community-logos/alibaba-open-source.png" width="180" alt="Alibaba Open Source logo">
  <br><br>
  <img src="./apps/landscape-web/public/community-logos/opendigger.png" width="210" alt="OpenDigger logo">&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="./apps/landscape-web/public/community-logos/kaiyuanshe.svg" width="150" alt="KAIYUANSHE logo">
</p>
