"""
Enquiry, Conversation Messaging, and Notification routes for Buyers and Artisans.
Milestone 11: Buyer Enquiries & Artisan Communication.
"""
from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from app.utils.decorators import role_required, get_active_user
from app.services.enquiry_service import EnquiryService

enquiry_bp = Blueprint('enquiry', __name__, url_prefix='/api')


# -------------------------------------------------------------
# Buyer Enquiry Routes
# -------------------------------------------------------------
@enquiry_bp.route('/buyer/enquiries', methods=['GET'])
@role_required('buyer')
def get_buyer_enquiries():
    """
    GET /api/buyer/enquiries
    Returns paginated enquiries submitted by the authenticated buyer.
    Accepts query params: status, sort (newest/oldest), page, per_page.
    """
    buyer_id = get_jwt_identity()
    result, status_code = EnquiryService.get_buyer_enquiries(buyer_id, request.args.to_dict())
    return jsonify(result), status_code


# -------------------------------------------------------------
# Shared Conversation & Enquiry Detail Routes
# -------------------------------------------------------------
@enquiry_bp.route('/enquiries/<enquiry_id>', methods=['GET'])
@jwt_required()
def get_enquiry_details(enquiry_id):
    """
    GET /api/enquiries/<enquiry_id>
    Retrieves enquiry details, status history, and messages.
    Enforces strict participant ownership.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = EnquiryService.get_enquiry_details(enquiry_id, str(user.id), user.role)
    return jsonify(result), status_code


@enquiry_bp.route('/enquiries/<enquiry_id>/messages', methods=['GET'])
@jwt_required()
def get_enquiry_messages(enquiry_id):
    """
    GET /api/enquiries/<enquiry_id>/messages
    Retrieves chronological messages for an enquiry.
    Automatically marks incoming messages as read.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = EnquiryService.get_enquiry_messages(enquiry_id, str(user.id), user.role)
    return jsonify(result), status_code


@enquiry_bp.route('/enquiries/<enquiry_id>/messages', methods=['POST'])
@jwt_required()
def send_enquiry_message(enquiry_id):
    """
    POST /api/enquiries/<enquiry_id>/messages
    Sends a follow-up conversation reply on an enquiry.
    Body: {"message": "..."}
    """
    user, err = get_active_user()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    result, status_code = EnquiryService.send_message(enquiry_id, str(user.id), user.role, data)
    return jsonify(result), status_code


@enquiry_bp.route('/enquiries/<enquiry_id>/status', methods=['PATCH', 'PUT', 'POST'])
@jwt_required()
def update_enquiry_status(enquiry_id):
    """
    PATCH /api/enquiries/<enquiry_id>/status
    Updates the lifecycle status of an enquiry.
    Body: {"status": "...", "notes": "..."}
    """
    user, err = get_active_user()
    if err:
        return err
    data = request.get_json(silent=True) or {}
    result, status_code = EnquiryService.update_enquiry_status(enquiry_id, str(user.id), user.role, data)
    return jsonify(result), status_code


# -------------------------------------------------------------
# In-App Notification Routes
# -------------------------------------------------------------
@enquiry_bp.route('/notifications', methods=['GET'])
@jwt_required()
def get_notifications():
    """
    GET /api/notifications
    Retrieves notifications for the authenticated user.
    Query params: unread_only (bool), page, per_page.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = EnquiryService.get_notifications(str(user.id), request.args.to_dict())
    return jsonify(result), status_code


@enquiry_bp.route('/notifications/<notification_id>/read', methods=['PATCH', 'PUT', 'POST'])
@jwt_required()
def mark_notification_read(notification_id):
    """
    PATCH /api/notifications/<notification_id>/read
    Marks a single notification as read.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = EnquiryService.mark_notification_read(notification_id, str(user.id))
    return jsonify(result), status_code


@enquiry_bp.route('/notifications/mark-all-read', methods=['POST'])
@jwt_required()
def mark_all_notifications_read():
    """
    POST /api/notifications/mark-all-read
    Marks all unread notifications for the user as read.
    """
    user, err = get_active_user()
    if err:
        return err
    result, status_code = EnquiryService.mark_all_notifications_read(str(user.id))
    return jsonify(result), status_code
