#!/usr/bin/env bash
# Lets this repository's main branch upload to Firebase App Distribution, with no Google key stored anywhere. Run once, in Google
# Cloud Shell (console.cloud.google.com, the >_ button) signed in as the project's owner. Running it again changes nothing.
# It makes a service account that can only manage App Distribution, and tells Google to accept GitHub's own proof of identity for
# it: this repository (by its number, so a repository that later takes the same name is refused), the main branch, and the
# `android-release` environment.
set -euo pipefail
project=keencaresstorefront
number=376048791630
repo_id=1399113572
account="android-release@$project.iam.gserviceaccount.com"
pool="projects/$number/locations/global/workloadIdentityPools/github"
here=(--project="$project" --location=global)

gcloud services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com firebaseappdistribution.googleapis.com --project="$project"
gcloud iam service-accounts describe "$account" --project="$project" >/dev/null 2>&1 ||
  gcloud iam service-accounts create android-release --project="$project" --display-name="GitHub: Android releases"
gcloud iam workload-identity-pools describe github "${here[@]}" >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools create github "${here[@]}" --display-name="GitHub Actions"
gcloud iam workload-identity-pools providers describe keencares "${here[@]}" --workload-identity-pool=github >/dev/null 2>&1 ||
  gcloud iam workload-identity-pools providers create-oidc keencares "${here[@]}" --workload-identity-pool=github \
    --display-name="KeenCares main branch" --issuer-uri="https://token.actions.githubusercontent.com" \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository_id=assertion.repository_id" \
    --attribute-condition="assertion.repository_id == '$repo_id' && assertion.ref == 'refs/heads/main' && assertion.environment == 'android-release'"

# a service account made a moment ago is not known everywhere yet
retry() { for _ in 1 2 3 4 5 6; do "$@" >/dev/null && return; sleep 10; done; echo "Failed: $*"; exit 1; }
retry gcloud iam service-accounts add-iam-policy-binding "$account" --project="$project" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/$pool/attribute.repository_id/$repo_id"
retry gcloud projects add-iam-policy-binding "$project" --role=roles/firebaseappdistro.admin --member="serviceAccount:$account" --condition=None
echo "Done: main can upload to App Distribution as $account"
