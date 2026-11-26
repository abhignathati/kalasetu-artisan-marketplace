"""
Master Regression Test Runner across Milestones 3 to 10.
Executes all test suites against live PostgreSQL database.
"""
import sys
import unittest
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from tests.run_tests import Milestone3TestSuite
from tests.test_milestone_4_dashboard import Milestone4DashboardTests
from tests.test_milestone_5_upload import Milestone5UploadTests
from tests.test_milestone_6_catalog import Milestone6CatalogTests
from tests.test_milestone_7_enhancement import Milestone7ImageEnhancementTests
from tests.test_milestone_8_pricing import Milestone8PricingAnalysisTests
from tests.test_milestone_9_opportunities import Milestone9MarketOpportunitiesTests
from tests.test_milestone_10_marketplace import Milestone10MarketplaceTests
from tests.test_milestone_11_enquiries import Milestone11EnquiryTests
from tests.test_milestone_12_orders import Milestone12OrderTests
from tests.test_milestone_13_recommendations import Milestone13RecommendationTests
from tests.test_milestone_14_admin import Milestone14AdminTests
from tests.test_milestone_15_integration_security import Milestone15IntegrationSecurityTests


def build_suite():
    loader = unittest.TestLoader()
    suite = unittest.TestSuite()

    milestone_suites = [
        ("Milestone 3: Authentication & Authorization", Milestone3TestSuite),
        ("Milestone 4: Artisan Dashboard & Onboarding", Milestone4DashboardTests),
        ("Milestone 5: Image Upload & Voice Description", Milestone5UploadTests),
        ("Milestone 6: AI-Powered Catalog Generator", Milestone6CatalogTests),
        ("Milestone 7: AI Product Image Enhancement", Milestone7ImageEnhancementTests),
        ("Milestone 8: Evidence-Based Market Price Analysis", Milestone8PricingAnalysisTests),
        ("Milestone 9: Market Opportunities & Insights", Milestone9MarketOpportunitiesTests),
        ("Milestone 10: Product Marketplace & Public Storefront", Milestone10MarketplaceTests),
        ("Milestone 11: Buyer Enquiries & Artisan Communication", Milestone11EnquiryTests),
        ("Milestone 12: Order Management & Purchase Workflow", Milestone12OrderTests),
        ("Milestone 13: Intelligent Buyer-Artisan Matching & Recommendations", Milestone13RecommendationTests),
        ("Milestone 14: Admin Dashboard & Platform Governance", Milestone14AdminTests),
        ("Milestone 15: Platform Integration & Security Hardening", Milestone15IntegrationSecurityTests),
    ]

    for title, test_case in milestone_suites:
        tests = loader.loadTestsFromTestCase(test_case)
        suite.addTests(tests)
        print(f"Loaded {tests.countTestCases()} tests for {title}")

    return suite


if __name__ == '__main__':
    suite = build_suite()
    print("=" * 70)
    print(f"Running complete regression suite ({suite.countTestCases()} total tests)...")
    print("=" * 70)
    runner = unittest.TextTestRunner(verbosity=2)
    result = runner.run(suite)

    print("\n" + "=" * 70)
    print(f"SUMMARY: Ran {result.testsRun} tests.")
    print(f"Passed: {result.testsRun - len(result.failures) - len(result.errors)}")
    print(f"Failures: {len(result.failures)}")
    print(f"Errors: {len(result.errors)}")
    print("=" * 70)

    if not result.wasSuccessful():
        sys.exit(1)
    sys.exit(0)
