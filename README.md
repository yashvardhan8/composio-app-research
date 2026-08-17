# Composio App Research Agent

An AI Product Ops research agent that investigates 100 applications and evaluates their API access, authentication methods, API surfaces, MCP availability, and buildability.

## What I Built

The project automates a research workflow across a predefined set of 100 apps.

The pipeline:

1. Searches for official developer and API documentation.
2. Collects relevant evidence URLs.
3. Fetches public documentation pages.
4. Structures the collected research into a consistent schema.
5. Verifies the structured results using a verification sample.
6. Analyzes the complete dataset to identify patterns.
7. Generates an interactive HTML case study.

## Key Results

- **100 apps** researched
- **100/100 apps** have evidence URLs
- Authentication methods analyzed
- API surfaces identified
- MCP availability evaluated
- Buildability classified
- Human verification loop included
- Interactive case study generated

## Tech Stack

- Node.js
- TypeScript
- Composio
- Composio Web Search
- Composio URL Fetch
- tsx
- Zod

## Setup

Clone the repository:

```bash
git clone https://github.com/yashvardhan8/composio-app-research.git
cd composio-app-research
