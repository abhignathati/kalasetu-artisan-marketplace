"""
Test suite for Milestone 11: Buyer Enquiries & Artisan Communication.
Automated unit and integration tests using Python standard library unittest.
Connects directly to live PostgreSQL.
"""
import sys
import uuid
import unittest
from pathlib import Path

backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from app import create_app
from extensions import db
from app.models.user import User
from app.models.product import Product, Category
from app.models.enquiry import BuyerEnquiry, EnquiryMessage, EnquiryStatusHistory
from app.models.notification import Notification


class Milestone11EnquiryTests(unittest.TestCase):
    """Test suite for Milestone 11 Buyer Enquiries, Conversation System & Notifications."""

    @classmethod
    def setUpClass(cls):
        cls.app = create_app('development')
        cls.app.config['TESTING'] = True
        cls.client = cls.app.test_client()

        # 1. Register Artisan A
        suffix_a = uuid.uuid4().hex[:8]
        cls.artisan_a_email = f"enq_artisan_a_{suffix_a}@crafts.org"
        phone_a = f"98{int(suffix_a, 16) % 100000000:08d}"
        res_a = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_a_email,
            "password": "Password123!",
            "full_name": "Devi Ikat Master",
            "role": "artisan",
            "phone_number": phone_a
        })
        reg_a = res_a.get_json() or {}
        if 'user' not in reg_a:
            raise RuntimeError(f"Artisan A registration failed ({res_a.status_code}): {reg_a}")
        cls.artisan_a_id = reg_a['user']['id']
        cls.artisan_a_token = reg_a['access_token']
        cls.artisan_a_headers = {"Authorization": f"Bearer {cls.artisan_a_token}"}

        # 2. Register Artisan B (for isolation tests)
        suffix_b = uuid.uuid4().hex[:8]
        cls.artisan_b_email = f"enq_artisan_b_{suffix_b}@crafts.org"
        phone_b = f"97{int(suffix_b, 16) % 100000000:08d}"
        res_b = cls.client.post('/api/auth/register', json={
            "email": cls.artisan_b_email,
            "password": "Password123!",
            "full_name": "Kishan Pottery",
            "role": "artisan",
            "phone_number": phone_b
        })
        reg_b = res_b.get_json() or {}
        if 'user' not in reg_b:
            raise RuntimeError(f"Artisan B registration failed ({res_b.status_code}): {reg_b}")
        cls.artisan_b_id = reg_b['user']['id']
        cls.artisan_b_token = reg_b['access_token']
        cls.artisan_b_headers = {"Authorization": f"Bearer {cls.artisan_b_token}"}

        # 3. Register Buyer 1
        suffix_buyer1 = uuid.uuid4().hex[:8]
        cls.buyer1_email = f"enq_buyer1_{suffix_buyer1}@fairtrade.org"
        phone_buyer1 = f"91{int(suffix_buyer1, 16) % 100000000:08d}"
        res_b1 = cls.client.post('/api/auth/register', json={
            "email": cls.buyer1_email,
            "password": "BuyerPassword123!",
            "full_name": "Radha Patron",
            "role": "buyer",
            "phone_number": phone_buyer1
        })
        reg_b1 = res_b1.get_json() or {}
        if 'user' not in reg_b1:
            raise RuntimeError(f"Buyer 1 registration failed ({res_b1.status_code}): {reg_b1}")
        cls.buyer1_id = reg_b1['user']['id']
        cls.buyer1_token = reg_b1['access_token']
        cls.buyer1_headers = {"Authorization": f"Bearer {cls.buyer1_token}"}

        # 4. Register Buyer 2 (for buyer isolation tests)
        suffix_buyer2 = uuid.uuid4().hex[:8]
        cls.buyer2_email = f"enq_buyer2_{suffix_buyer2}@fairtrade.org"
        phone_buyer2 = f"92{int(suffix_buyer2, 16) % 100000000:08d}"
        res_b2 = cls.client.post('/api/auth/register', json={
            "email": cls.buyer2_email,
            "password": "BuyerPassword123!",
            "full_name": "Suresh Collector",
            "role": "buyer",
            "phone_number": phone_buyer2
        })
        reg_b2 = res_b2.get_json() or {}
        if 'user' not in reg_b2:
            raise RuntimeError(f"Buyer 2 registration failed ({res_b2.status_code}): {reg_b2}")
        cls.buyer2_id = reg_b2['user']['id']
        cls.buyer2_token = reg_b2['access_token']
        cls.buyer2_headers = {"Authorization": f"Bearer {cls.buyer2_token}"}

        # Set up test product for Artisan A
        with cls.app.app_context():
            cat = Category.query.first()
            cls.cat_id = cat.id if cat else None

            cls.product_a = Product(
                artisan_id=cls.artisan_a_id,
                category_id=cls.cat_id,
                title=f"Handloom Pochampally Silk Saree {suffix_a}",
                description="Traditional handwoven silk saree with double-ikat motifs.",
                base_price=4500.00,
                suggested_market_price=5200.00,
                status='listed',
                stock_quantity=4
            )
            db.session.add(cls.product_a)
            db.session.commit()
            cls.product_a_id = str(cls.product_a.id)

    def test_01_create_enquiry_via_marketplace(self):
        """Test 1: Buyer submits enquiry via marketplace; creates enquiry, message, and artisan notification."""
        payload = {
            "buyer_name": "Radha Patron",
            "buyer_email": self.buyer1_email,
            "buyer_phone": "9123456789",
            "message": "Is this authentic natural dyed silk? Can it be delivered by Diwali?"
        }
        res = self.client.post(
            f'/api/marketplace/products/{self.product_a_id}/enquire',
            headers=self.buyer1_headers,
            json=payload
        )
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertIn('enquiry', data)
        self.__class__.enquiry_id = data['enquiry']['id']
        self.assertEqual(data['enquiry']['status'], 'pending')
        self.assertEqual(data['enquiry']['artisan_id'], self.artisan_a_id)
        self.assertEqual(data['enquiry']['buyer_id'], self.buyer1_id)

        # Verify initial notification was generated for Artisan A
        with self.app.app_context():
            notif = Notification.query.filter_by(
                user_id=self.artisan_a_id,
                enquiry_id=self.enquiry_id
            ).first()
            self.assertIsNotNone(notif)
            self.assertEqual(notif.type, 'new_enquiry')
            self.assertFalse(notif.is_read)

    def test_02_buyer_enquiry_listing(self):
        """Test 2: Buyer views their own enquiries on /api/buyer/enquiries."""
        res = self.client.get('/api/buyer/enquiries', headers=self.buyer1_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertGreaterEqual(data['count'], 1)
        enquiry_ids = [e['id'] for e in data['enquiries']]
        self.assertIn(self.enquiry_id, enquiry_ids)

        # Check product and artisan preview
        enq = next(e for e in data['enquiries'] if e['id'] == self.enquiry_id)
        self.assertIsNotNone(enq['product'])
        self.assertEqual(enq['product']['id'], self.product_a_id)
        self.assertIsNotNone(enq['artisan'])
        self.assertEqual(enq['artisan']['id'], self.artisan_a_id)

    def test_03_buyer_isolation(self):
        """Test 3: Buyer 2 cannot access Buyer 1's enquiries."""
        # Listing isolation
        res_list = self.client.get('/api/buyer/enquiries', headers=self.buyer2_headers)
        self.assertEqual(res_list.status_code, 200)
        data = res_list.get_json()
        buyer2_ids = [e['id'] for e in data['enquiries']]
        self.assertNotIn(self.enquiry_id, buyer2_ids)

        # Detail route 403 Forbidden
        res_detail = self.client.get(f'/api/enquiries/{self.enquiry_id}', headers=self.buyer2_headers)
        self.assertEqual(res_detail.status_code, 403)

    def test_04_artisan_enquiry_inbox(self):
        """Test 4: Artisan A views enquiries for their products."""
        res = self.client.get('/api/artisan/enquiries', headers=self.artisan_a_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        enquiry_ids = [e['id'] for e in data['enquiries']]
        self.assertIn(self.enquiry_id, enquiry_ids)

    def test_05_artisan_isolation(self):
        """Test 5: Artisan B cannot access Artisan A's enquiries."""
        # Listing isolation
        res_list = self.client.get('/api/artisan/enquiries', headers=self.artisan_b_headers)
        self.assertEqual(res_list.status_code, 200)
        data = res_list.get_json()
        artisan_b_ids = [e['id'] for e in data['enquiries']]
        self.assertNotIn(self.enquiry_id, artisan_b_ids)

        # Direct access 403 Forbidden
        res_detail = self.client.get(f'/api/enquiries/{self.enquiry_id}', headers=self.artisan_b_headers)
        self.assertEqual(res_detail.status_code, 403)

    def test_06_artisan_sends_reply(self):
        """Test 6: Artisan replies to enquiry; updates status to 'responded' and notifies buyer."""
        reply_payload = {
            "message": "Yes, this is 100% pure mulberry silk dyed with plant extracts. We can dispatch it in 3 days."
        }
        res = self.client.post(
            f'/api/enquiries/{self.enquiry_id}/messages',
            headers=self.artisan_a_headers,
            json=reply_payload
        )
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['data']['sender_role'], 'artisan')
        self.assertEqual(data['enquiry_status'], 'responded')

        # Check notification was created for Buyer 1
        with self.app.app_context():
            notif = Notification.query.filter_by(
                user_id=self.buyer1_id,
                enquiry_id=self.enquiry_id,
                type='new_reply'
            ).first()
            self.assertIsNotNone(notif)
            self.assertFalse(notif.is_read)

    def test_07_buyer_sends_follow_up(self):
        """Test 7: Buyer replies; moves status to 'in_discussion' and persists conversation."""
        reply_payload = {
            "message": "Thank you! Could you please share the exact border zari width?"
        }
        res = self.client.post(
            f'/api/enquiries/{self.enquiry_id}/messages',
            headers=self.buyer1_headers,
            json=reply_payload
        )
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertEqual(data['data']['sender_role'], 'buyer')
        self.assertEqual(data['enquiry_status'], 'in_discussion')

    def test_08_conversation_persistence_and_read_tracking(self):
        """Test 8: Chronological conversation retrieval and automatic read tracking."""
        res = self.client.get(f'/api/enquiries/{self.enquiry_id}/messages', headers=self.artisan_a_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertGreaterEqual(data['count'], 2)

        # Verify messages sent to Artisan A are now marked as is_read = True
        with self.app.app_context():
            msgs_to_artisan = EnquiryMessage.query.filter_by(
                enquiry_id=self.enquiry_id,
                recipient_id=self.artisan_a_id
            ).all()
            for m in msgs_to_artisan:
                self.assertTrue(m.is_read)

    def test_09_status_update_permissions(self):
        """Test 9: Status workflow transitions and role permission enforcement."""
        # 1. Artisan accepts enquiry -> HTTP 200
        res_accept = self.client.patch(
            f'/api/enquiries/{self.enquiry_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "accepted", "notes": "Agreed on terms and delivery date."}
        )
        self.assertEqual(res_accept.status_code, 200)
        data_accept = res_accept.get_json()
        self.assertEqual(data_accept['enquiry']['status'], 'accepted')

        # 2. Buyer attempts to mark as 'accepted' or 'rejected' -> HTTP 403 Forbidden
        res_forbidden = self.client.patch(
            f'/api/enquiries/{self.enquiry_id}/status',
            headers=self.buyer1_headers,
            json={"status": "rejected"}
        )
        self.assertEqual(res_forbidden.status_code, 403)

        # 3. Buyer closes enquiry -> HTTP 200
        res_close = self.client.patch(
            f'/api/enquiries/{self.enquiry_id}/status',
            headers=self.buyer1_headers,
            json={"status": "closed", "notes": "Order placed successfully."}
        )
        self.assertEqual(res_close.status_code, 200)
        data_close = res_close.get_json()
        self.assertEqual(data_close['enquiry']['status'], 'closed')

        # 4. Attempt to send reply on closed enquiry -> HTTP 400 Bad Request
        res_closed_reply = self.client.post(
            f'/api/enquiries/{self.enquiry_id}/messages',
            headers=self.buyer1_headers,
            json={"message": "Can I still ask a question?"}
        )
        self.assertEqual(res_closed_reply.status_code, 400)

        # 5. Attempt to reopen closed enquiry -> HTTP 400 Bad Request
        res_reopen = self.client.patch(
            f'/api/enquiries/{self.enquiry_id}/status',
            headers=self.artisan_a_headers,
            json={"status": "pending"}
        )
        self.assertEqual(res_reopen.status_code, 400)

    def test_10_notifications_lifecycle(self):
        """Test 10: Notification retrieval, unread count, and marking notifications as read."""
        # Retrieve notifications for Buyer 1
        res = self.client.get('/api/notifications', headers=self.buyer1_headers)
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertEqual(data['status'], 'success')
        self.assertGreaterEqual(len(data['notifications']), 1)
        first_notif_id = data['notifications'][0]['id']

        # Mark single notification as read
        res_read = self.client.patch(
            f'/api/notifications/{first_notif_id}/read',
            headers=self.buyer1_headers
        )
        self.assertEqual(res_read.status_code, 200)
        self.assertTrue(res_read.get_json()['notification']['is_read'])

        # Mark all notifications as read
        res_all = self.client.post('/api/notifications/mark-all-read', headers=self.buyer1_headers)
        self.assertEqual(res_all.status_code, 200)

        # Verify unread count is now 0
        res_verify = self.client.get('/api/notifications', headers=self.buyer1_headers)
        self.assertEqual(res_verify.get_json()['unread_count'], 0)

    def test_11_unauthenticated_requests_rejected(self):
        """Test 11: Endpoints without JWT token return 401 Unauthorized."""
        res_buyer = self.client.get('/api/buyer/enquiries')
        self.assertEqual(res_buyer.status_code, 401)

        res_artisan = self.client.get('/api/artisan/enquiries')
        self.assertEqual(res_artisan.status_code, 401)

        res_detail = self.client.get(f'/api/enquiries/{self.enquiry_id}')
        self.assertEqual(res_detail.status_code, 401)

        res_msg = self.client.post(f'/api/enquiries/{self.enquiry_id}/messages', json={"message": "test"})
        self.assertEqual(res_msg.status_code, 401)

        res_notif = self.client.get('/api/notifications')
        self.assertEqual(res_notif.status_code, 401)


if __name__ == '__main__':
    unittest.main()
