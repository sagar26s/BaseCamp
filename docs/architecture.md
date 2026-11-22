# Architecture: before and after the cloud exit

GitHub renders these Mermaid diagrams directly. The report has the same diagrams as images.

## Before (2022): HEY on AWS, Basecamp in colo plus AWS services

```mermaid
flowchart LR
  U[Users] --> CF[CloudFront CDN]
  U --> ALB[AWS load balancers]
  subgraph AWS["AWS us-east-1 (rented)"]
    ALB --> EKS["EKS clusters<br/>Rails app + job pods on EC2"]
    EKS --> RDS[("Aurora MySQL (RDS)")]
    EKS --> EC[("ElastiCache Redis")]
    EKS --> OS[("OpenSearch<br/>search + logs")]
    EKS --> S3[("S3: ~8 PB of files<br/>replicated across regions")]
    CF --> S3
  end
  subgraph Colo["Deft colo, Chicago + Ashburn (owned servers)"]
    BC["Basecamp 3/4, Basecamp 2<br/>app, MySQL, Redis"]
  end
  U --> BC
  BC --> OS
  BC --> S3
```

## After (2023 to 2025): everything on owned hardware

```mermaid
flowchart LR
  U[Users] --> CDN[Third-party CDN]
  U -->|BGP anycast| P1
  U -->|BGP anycast| P2
  subgraph Ashburn["Deft / Summit, Ashburn VA: 4 x 48U cabinets, ~90 servers, 40 kW"]
    P1[kamal-proxy] --> A1["Rails containers<br/>deployed by Kamal"]
    A1 --> M1[("MySQL 8")]
    A1 --> R1[("Redis")]
    A1 --> E1[("Elasticsearch")]
    A1 --> F1[("Pure Storage FlashBlade<br/>S3-compatible")]
  end
  subgraph Chicago["Deft / Summit, Chicago IL: 4 x 48U cabinets, ~90 servers, 40 kW"]
    P2[kamal-proxy] --> A2["Rails containers"]
    A2 --> M2[("MySQL 8 replica")]
    A2 --> R2[("Redis")]
    A2 --> E2[("Elasticsearch")]
    A2 --> F2[("Pure Storage FlashBlade")]
  end
  M1 <-.->|replication| M2
  F1 <-.->|replication, ~1,000 miles| F2
```

## Service-by-service mapping

| Layer | 2022 (AWS) | 2023 to 2025 (owned) |
|---|---|---|
| CDN | CloudFront | External CDN |
| Load balancing | AWS ALB / NLB | kamal-proxy + BGP anycast across two sites |
| App and job servers | EKS (Kubernetes) on EC2 | Docker containers on Dell R7625, deployed by Kamal |
| Database | Aurora MySQL (RDS) | Self-run MySQL 8 with replicas (Percona help as needed) |
| Cache | ElastiCache Redis | Self-run Redis |
| Search and logs | OpenSearch Service | Open-source Elasticsearch |
| Files | S3, ~8 PB, replicated | Pure Storage FlashBlade, 18 PB across two sites (S3-compatible API) |
| Physical layer | AWS's data centers | Deft (now Summit) colocation: racks, power, cooling, network, remote hands |
| Ops team | Same people | Same people (37signals' claim) |

## Our project's own architecture

```mermaid
flowchart LR
  Dev[Team commits] --> GH[GitHub repository]
  GH --> CI["GitHub Actions CI<br/>type-check, unit tests, experiments, lab demo"]
  GH --> CD["GitHub Actions deploy"] --> Pages["GitHub Pages<br/>static calculator (live URL)"]
  subgraph Calc["Calculator (React + TypeScript, runs in the browser)"]
    PB["Price book<br/>AWS + GCP list prices"] --> Model["Cost model<br/>cloud, colo, TCO, sensitivity"]
    WL["Reconstructed 2022 workload"] --> Model
    Model --> UI["Charts + tables"]
  end
  Pages --> Calc
  Model --> Exp["experiments script -> results/RESULTS.md"]
```
