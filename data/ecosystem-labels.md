# Landscape ecosystem labels

One reviewed directed record per consumer → provider in landscape-ecosystem.json.
Both endpoints use exact landscape display names; reconcile renames before refresh.
The reverse view is derived, never entered separately. A supported option is not evidence of production use.

- dependency: a direct manifest declaration, not a transitive lockfile hit.
- optional: a feature, extra, peer or conditional package.
- protocol: documented implementation or support, not a dependency on all servers.
- integration: an official adapter, backend, configuration guide or compatibility statement.

Record type, usage (concrete role), source (project-owned manifest, adapter or docs)
and checked (UTC YYYY-MM). Prefer specific documentation over generic SDK descriptions.
Keep one strongest source per pair. If evidence changes, review the old and new
sources together; never delete on timeout, missing checkout or a 404 alone.

Monthly, start the local site on port 3000. Run scripts/scan_integrations.py with
a fresh disposable directory argument using the project Python environment.
Review JSON lines: manifest candidates, README leads marked review, and recheck
records requiring manual confirmation. Also consult external integration guides;
mentions, comparisons, planned support and badges do not qualify. Check stderr.
Review missing repository mappings in ecosystem-repos.json and package aliases
in ecosystem-packages.json. Reconcile Stars separately using landscape_edges.py.
Never replace the graph with scanner output. After approval validate endpoints,
unique pairs, source links, type and date. The UI orders each direction by the
sum of log1p(Stars) and log1p(OpenRank), showing four before expansion.
