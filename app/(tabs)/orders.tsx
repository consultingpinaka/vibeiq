import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { ArrowLeft, Receipt, Calendar, CreditCard, ShoppingBag } from 'lucide-react-native';
import { StripeService } from '@/services/stripe';
import { products, getProductByPriceId } from '@/src/stripe-config';

export default function OrdersScreen() {
  const insets = useSafeAreaInsets();
  const [orders, setOrders] = useState<any[]>([]);
  const [subscription, setSubscription] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const goHome = () => {
    router.push('/(tabs)');
  };

  useEffect(() => {
    loadOrdersAndSubscription();
  }, []);

  const loadOrdersAndSubscription = async () => {
    try {
      const [ordersData, subscriptionData] = await Promise.all([
        StripeService.getUserOrders(),
        StripeService.getUserSubscription(),
      ]);
      
      setOrders(ordersData);
      setSubscription(subscriptionData);
    } catch (error) {
      console.error('Error loading orders and subscription:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatAmount = (amount: number, currency: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: (currency || 'usd').toUpperCase(),
    }).format(amount / 100);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
      case 'active':
        return '#10B981';
      case 'pending':
        return '#F59E0B';
      case 'canceled':
      case 'failed':
        return '#EF4444';
      default:
        return '#6B7280';
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
        <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <TouchableOpacity style={styles.backButton} onPress={goHome}>
            <ArrowLeft size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Orders & Subscription</Text>
          </View>
        </LinearGradient>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#8B5CF6" />
          <Text style={styles.loadingText}>Loading your orders...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { paddingTop: 0 }]} edges={['left', 'right', 'bottom']}>
      <LinearGradient colors={['#667eea', '#764ba2']} style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <TouchableOpacity style={styles.backButton} onPress={goHome}>
          <ArrowLeft size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <View style={styles.iconContainer}>
            <ShoppingBag size={32} color="#FFFFFF" />
          </View>
          <Text style={styles.headerTitle}>Orders & Subscription</Text>
          <Text style={styles.headerSubtitle}>
            View your purchase history and subscription status
          </Text>
        </View>
      </LinearGradient>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {subscription && (
          <View style={styles.subscriptionCard}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleContainer}>
                <CreditCard size={20} color="#8B5CF6" />
                <Text style={styles.cardTitle}>Current Subscription</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: getStatusColor(subscription.subscription_status) }]}>
                <Text style={styles.statusText}>
                  {subscription.subscription_status === 'active' ? 'Active' : subscription.subscription_status}
                </Text>
              </View>
            </View>
            
            <View style={styles.subscriptionDetails}>
              <Text style={styles.subscriptionPlan}>
                {getProductByPriceId(subscription.price_id)?.name || products[0].name}
              </Text>
              {subscription.current_period_end && (
                <Text style={styles.subscriptionPeriod}>
                  One-time purchase
                </Text>
              )}
              {subscription.payment_method_brand && subscription.payment_method_last4 && (
                <Text style={styles.paymentMethod}>
                  {subscription.payment_method_brand.toUpperCase()} •••• {subscription.payment_method_last4}
                </Text>
              )}
            </View>
          </View>
        )}

        <View style={styles.ordersSection}>
          <Text style={styles.sectionTitle}>Order History</Text>
          
          {orders.length === 0 ? (
            <View style={styles.emptyState}>
              <Receipt size={48} color="#9CA3AF" />
              <Text style={styles.emptyTitle}>No Orders Yet</Text>
              <Text style={styles.emptyDescription}>
                Your purchase history will appear here once you make your first order.
              </Text>
            </View>
          ) : (
            <View style={styles.ordersList}>
              {orders.map((order) => (
                <View key={order.order_id} style={styles.orderCard}>
                  <View style={styles.orderHeader}>
                    <View style={styles.orderInfo}>
                      <Text style={styles.orderId}>Order #{order.order_id}</Text>
                      <View style={styles.orderMeta}>
                        <Calendar size={14} color="#6B7280" />
                        <Text style={styles.orderDate}>{formatDate(order.order_date)}</Text>
                      </View>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.order_status) }]}>
                      <Text style={styles.statusText}>{order.order_status}</Text>
                    </View>
                  </View>
                  
                  <View style={styles.orderDetails}>
                    <Text style={styles.orderProduct}>
                      {getProductByPriceId(subscription?.price_id)?.name || products[0].name}
                    </Text>
                    <Text style={styles.orderAmount}>
                      {formatAmount(order.amount_total, order.currency)}
                    </Text>
                  </View>
                  
                  <View style={styles.orderFooter}>
                    <Text style={styles.paymentStatus}>
                      Payment: {order.payment_status}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  header: {
    paddingBottom: 8,
    position: 'relative',
  },
  backButton: {
    position: 'absolute',
    top: 40,
    left: 24,
    zIndex: 1,
    padding: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 20,
  },
  headerContent: {
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 2,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
    textAlign: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#6B7280',
    marginTop: 16,
  },
  subscriptionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginTop: 8,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textTransform: 'capitalize',
  },
  subscriptionDetails: {
    gap: 8,
  },
  subscriptionPlan: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  subscriptionPeriod: {
    fontSize: 14,
    color: '#6B7280',
  },
  paymentMethod: {
    fontSize: 14,
    color: '#6B7280',
  },
  ordersSection: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#374151',
    marginBottom: 16,
  },
  emptyState: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
    boxShadow: '0px 2px 8px rgba(0,0,0,0.1)',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
  ordersList: {
    gap: 16,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    boxShadow: '0px 1px 4px rgba(0,0,0,0.05)',
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderInfo: {
    flex: 1,
  },
  orderId: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  orderMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  orderDate: {
    fontSize: 12,
    color: '#6B7280',
  },
  orderDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  orderProduct: {
    fontSize: 14,
    color: '#4B5563',
  },
  orderAmount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  orderFooter: {
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 8,
  },
  paymentStatus: {
    fontSize: 12,
    color: '#6B7280',
    textTransform: 'capitalize',
  },
});