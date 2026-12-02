"""Campaign priority weighting is explicit and order-aware."""
import unittest
from veyo.campaign import campaign_score, default_weights


class CampaignTests(unittest.TestCase):
    def targets(self):
        return [{"id": "logo", "label": "Logo", "role": "logo", "priority": 1, "attention_share": .05, "area_share": .02},
                {"id": "shoe", "label": "Shoe", "role": "product", "priority": 3, "attention_share": .40, "area_share": .30}]

    def test_weights_combine_role_and_target_priority(self):
        score = campaign_score(self.targets(), "consideration", default_weights("consideration"))
        weights = {t["id"]: t["weight"] for t in score["targets"]}
        self.assertEqual(weights, {"logo": 1, "shoe": 9})
        self.assertTrue(score["aligned"])
        self.assertAlmostEqual(score["weighted_share"], (1*.05 + 9*.40) / 10)
        self.assertAlmostEqual(score["weighted_lift"], (1*.05 + 9*.40) / (1*.02 + 9*.30))

    def test_awareness_can_rank_the_logo_first_and_flag_misalignment(self):
        targets = self.targets(); targets[0]["priority"] = 3
        score = campaign_score(targets, "awareness", default_weights("awareness"))
        self.assertEqual(score["priority_leader"], "logo")
        self.assertEqual(score["attention_leader"], "shoe")
        self.assertFalse(score["aligned"])

    def test_unknown_objective_is_rejected(self):
        with self.assertRaises(ValueError):
            default_weights("virality")
